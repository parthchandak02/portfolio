import fs from 'fs';
import * as THREE from 'three';
import {
  mergeGeometries,
  mergeVertices,
} from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { Document, NodeIO } from '@gltf-transform/core';
import {
  EXTMeshoptCompression,
  KHRMeshQuantization,
} from '@gltf-transform/extensions';
import {
  weld,
  simplify,
  meshopt,
  prune,
  dedup,
} from '@gltf-transform/functions';
import {
  MeshoptEncoder,
  MeshoptSimplifier,
  MeshoptDecoder,
} from 'meshoptimizer';
const { tree, geos } = JSON.parse(fs.readFileSync(process.argv[2]));
const dec = (s) =>
  new Float32Array(new Uint8Array(Buffer.from(s, 'base64')).buffer);
const M = (a) => new THREE.Matrix4().fromArray(a);
const find = (n, f, path = []) => {
  if (f(n, path)) return n;
  for (const k of n.kids) {
    const r = find(k, f, [...path, n]);
    if (r) return r;
  }
};
const bot = find(tree, (n) => n.name === 'Bot');
const by = (r, name) => find(r, (n) => n.name === name);
const top = by(bot, 'Top part'),
  bottom = by(bot, 'Bottom');
const R = (name, node, parent) => ({ name, node, parent, parts: {} });
const armR = by(
    top.kids.find((k) => k.name === 'Hand'),
    'Hand LEFT'
  ),
  armL = by(by(top, 'Hand Instance'), 'Hand LEFT');
const legR = by(bottom, 'Leg Left'),
  legL = by(bottom, 'Leg Left Instance');
const rigs = [
  R('torso', top, null),
  R('neck', by(top, 'Neck'), 'torso'),
  R('head', by(top, 'Head'), 'torso'),
  R('pelvis', bottom, null),
];
for (const [s, a, l] of [
  ['R', armR, legR],
  ['L', armL, legL],
]) {
  rigs.push(
    R('arm' + s, a, 'torso'),
    R('elbow' + s, by(a, 'elbow'), 'arm' + s),
    R('hip' + s, by(l, 'femur'), 'pelvis'),
    R('knee' + s, by(l, 'shin'), 'hip' + s),
    R('foot' + s, by(l, 'Foot'), 'knee' + s)
  );
}
const rigOf = new Map(rigs.map((r) => [r.node, r]));
const walk = (n, rig) => {
  rig = rigOf.get(n) || rig;
  if (n.geo && rig) {
    const e = geos[n.geo];
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(dec(e.P), 3));
    g.setAttribute('normal', new THREE.BufferAttribute(dec(e.N), 3));
    g.setIndex(e.I || [...Array(g.attributes.position.count).keys()]);
    const rel = M(rig.node.world).invert().multiply(M(n.world));
    g.applyMatrix4(rel);
    if (rel.determinant() < 0) {
      const i = g.index.array;
      for (let k = 0; k < i.length; k += 3) {
        const t = i[k];
        i[k] = i[k + 1];
        i[k + 1] = t;
      }
    }
    (rig.parts[n.mat] ??= []).push(g);
  }
  n.kids.forEach((k) => walk(k, rig));
};
walk(bot, null);
const doc = new Document();
const buf = doc.createBuffer();
const mats = {};
const nodes = {};
const scene = doc.createScene('nexbot');
const root = doc.createNode('nexbot');
scene.addChild(root);
doc.getRoot().getAsset().copyright =
  'NEXBOT - robot character concept by aximoris, Spline Community, CC BY 4.0. Changes: converted to glTF, parts regrouped into joints, simplified, materials removed. https://community.spline.design/file/615b9422-9985-43f6-8593-d7d7bc3b0be1';
const meshes = {};
for (const r of rigs) {
  const pw = r.parent
    ? M(rigs.find((x) => x.name === r.parent).node.world)
    : M(bot.world);
  const loc = pw.invert().multiply(M(r.node.world));
  const p = new THREE.Vector3(),
    q = new THREE.Quaternion(),
    s = new THREE.Vector3();
  loc.decompose(p, q, s);
  const err = new THREE.Matrix4()
    .compose(p, q, s)
    .elements.reduce(
      (m, x, i) => Math.max(m, Math.abs(x - loc.elements[i])),
      0
    );
  const node = (nodes[r.name] = doc
    .createNode(r.name)
    .setTranslation(p.toArray())
    .setRotation(q.toArray())
    .setScale(s.toArray()));
  (r.parent ? nodes[r.parent] : root).addChild(node);
  const key = r.name.replace(/[LR]$/, '');
  let mesh = meshes[key];
  if (!mesh) {
    mesh = meshes[key] = doc.createMesh(key);
    for (const [m, gs] of Object.entries(r.parts)) {
      let g = mergeVertices(mergeGeometries(gs), 1e-3);
      g.computeBoundingBox();
      const mat = (mats[m] ??= doc
        .createMaterial(m)
        .setBaseColorFactor(
          {
            Head: [0, 0, 0, 1],
            Body: [0.1, 0.1, 0.1, 1],
            Parts: [0.5, 0.5, 0.5, 1],
          }[m]
        ));
      mesh.addPrimitive(
        doc
          .createPrimitive()
          .setMaterial(mat)
          .setIndices(
            doc
              .createAccessor()
              .setType('SCALAR')
              .setArray(new Uint32Array(g.index.array))
              .setBuffer(buf)
          )
          .setAttribute(
            'POSITION',
            doc
              .createAccessor()
              .setType('VEC3')
              .setArray(new Float32Array(g.attributes.position.array))
              .setBuffer(buf)
          )
          .setAttribute(
            'NORMAL',
            doc
              .createAccessor()
              .setType('VEC3')
              .setArray(new Float32Array(g.attributes.normal.array))
              .setBuffer(buf)
          )
      );
      console.log(
        key,
        m,
        'tris',
        g.index.count / 3,
        'v',
        g.attributes.position.count,
        JSON.stringify(g.boundingBox.min.toArray().map(Math.round)),
        JSON.stringify(g.boundingBox.max.toArray().map(Math.round))
      );
    }
  }
  node.addChild(doc.createNode(r.name + '_mesh').setMesh(mesh));
  console.log(
    r.name,
    p
      .toArray()
      .map((x) => x.toFixed(1))
      .join(),
    's',
    s
      .toArray()
      .map((x) => x.toFixed(2))
      .join(),
    'err',
    err.toFixed(4),
    new THREE.Euler()
      .setFromQuaternion(q)
      .toArray()
      .slice(0, 3)
      .map((x) => x.toFixed(2))
      .join()
  );
}
await MeshoptEncoder.ready;
await MeshoptSimplifier.ready;
await doc.transform(
  weld(),
  simplify({
    simplifier: MeshoptSimplifier,
    ratio: 0.5,
    error: 0.0004,
    lockBorder: true,
  }),
  dedup(),
  prune(),
  meshopt({
    encoder: MeshoptEncoder,
    level: 'medium',
    quantizePosition: 16,
    quantizeNormal: 10,
  })
);
let t = 0;
doc
  .getRoot()
  .listMeshes()
  .forEach((m) =>
    m.listPrimitives().forEach((p) => (t += p.getIndices().getCount() / 3))
  );
const io = new NodeIO()
  .registerExtensions([EXTMeshoptCompression, KHRMeshQuantization])
  .registerDependencies({
    'meshopt.encoder': MeshoptEncoder,
    'meshopt.decoder': MeshoptDecoder,
  });
await io.write(process.argv[3], doc);
console.log('unique tris', t, fs.statSync(process.argv[3]).size);
console.log(
  doc
    .getRoot()
    .listNodes()
    .map((n) => n.getName() + ':' + n.getScale().map((x) => x.toFixed(2)))
    .join(' ')
);
