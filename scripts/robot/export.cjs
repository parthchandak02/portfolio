const { chromium } = require('playwright');
const fs = require('fs');
(async () => {
  const b = await chromium.launch({
    args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
  });
  const p = await b.newPage({ viewport: { width: 300, height: 220 } });
  await p.goto(process.argv[2]);
  await p.waitForFunction('window.ok', null, { timeout: 50000 });
  const r = await p.evaluate(() => {
    const s = a._scene;
    s.updateMatrixWorld(true);
    const geos = {};
    const enc = (arr) => {
      const f = new Float32Array(arr);
      let u = new Uint8Array(f.buffer),
        o = '';
      for (let i = 0; i < u.length; i += 32768)
        o += String.fromCharCode.apply(null, u.subarray(i, i + 32768));
      return btoa(o);
    };
    const walk = (o) => {
      const g = o.geometry;
      let geo = null;
      if (g && g.attributes && g.attributes.position) {
        geo = g.uuid;
        if (!geos[geo]) {
          const n = g.attributes.position.count,
            P = [],
            N = [];
          for (let i = 0; i < n; i++) {
            P.push(
              g.attributes.position.getX(i),
              g.attributes.position.getY(i),
              g.attributes.position.getZ(i)
            );
            N.push(
              g.attributes.normal.getX(i),
              g.attributes.normal.getY(i),
              g.attributes.normal.getZ(i)
            );
          }
          geos[geo] = {
            P: enc(P),
            N: enc(N),
            I: g.index ? Array.from(g.index.array) : null,
          };
        }
      }
      let m = o.material;
      m = Array.isArray(m) ? m[0] : m;
      return {
        name: o.name,
        type: o.type,
        vis: o.visible,
        world: o.matrixWorld.toArray(),
        geo,
        mat: m && m.name,
        kids: o.children.map(walk),
      };
    };
    return { tree: walk(s), geos };
  });
  fs.writeFileSync(process.argv[3], JSON.stringify(r));
  await b.close();
})();
