import './SceneCredit.css';

// Who made the background's model, for a scene whose licence asks for it (`credit` in src/scenes/index.js).
// It shows at the end of the page, and at the foot of the playground.
const SceneCredit = ({ credit, inPlay = false }) =>
  credit ? (
    <p className={`scene-credit${inPlay ? ' scene-credit--play' : ''}`}>
      {'3D robot: '}
      <a href={credit.url} target="_blank" rel="noopener noreferrer">
        {credit.title}
      </a>
      {` by ${credit.author}, `}
      <a
        href={credit.licenceUrl}
        target="_blank"
        rel="license noopener noreferrer"
      >
        {credit.licence}
      </a>
      {`, ${credit.changes}`}
    </p>
  ) : null;

export default SceneCredit;
