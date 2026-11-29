// React import removed - not needed with modern JSX transform
import { useRef, useEffect, useState } from 'react';
import { ReactTyped } from 'react-typed';
import { useTypewriterHighlight } from '../contexts/TypewriterHighlightContext';
import { timelineDataByCategory } from '../data/timelineData';
import {
  BACK_DELAY_MS,
  clearHighlightTimers,
  holdRoleHighlight,
  scheduleRoleHighlight,
} from './typewriterTiming';
import { reducedMotion } from '../hooks/glassMotion';
import './UITypewriter.css';

// The role held now, from its card, so this line stays current by itself
const now = timelineDataByCategory.experience.find((c) =>
  /\bpresent\b/i.test(c.date)
);
const currentRole = now && `${now.title} at ${now.company}`;

const UITypewriter = ({ lightMode }) => {
  const { updateCurrentPhrase, getTypewriterData, getFullSentences } =
    useTypewriterHighlight();
  const highlightTimerRef = useRef(null);
  const clearTimerRef = useRef(null);
  // The page renders client-only, so the setting can be read on the first render
  const [still] = useState(() => reducedMotion());

  // Get professional titles and sentences from the centralized context
  const professionalTitles = getTypewriterData();
  const fullSentences = getFullSentences();

  const firstRole = professionalTitles[0];
  const firstTitle = firstRole?.title;
  // The context hands out a new setter each render; keep the latest so the hold below runs once
  const updateRef = useRef(updateCurrentPhrase);
  updateRef.current = updateCurrentPhrase;

  // Cleanup timers on component unmount
  useEffect(() => {
    return () => {
      clearHighlightTimers(highlightTimerRef, clearTimerRef);
    };
  }, []);

  // Reduced motion: the first role is shown whole, so its highlight stays on
  useEffect(() => {
    if (!still || !firstTitle) return undefined;
    holdRoleHighlight({
      title: firstTitle,
      updateCurrentPhrase: (phrase) => updateRef.current(phrase),
      highlightTimerRef,
      clearTimerRef,
    });
    return () => updateRef.current('');
  }, [still, firstTitle]);

  return (
    <div className="ui-typewriter-container">
      {/* The name types itself in, large and bold; its full width is held from the start so nothing below moves */}
      <p
        className={`ui-typewriter-name ${lightMode ? 'ui-typewriter--light' : 'ui-typewriter--dark'}`}
      >
        <span className="ui-typewriter-name__hold" aria-hidden="true">
          Parth Chandak
        </span>
        <span className="ui-typewriter-name__typed">
          {still ? (
            'Parth Chandak'
          ) : (
            <ReactTyped
              strings={['Parth Chandak']}
              typeSpeed={20}
              startDelay={0}
              showCursor={false}
              loop={false}
            />
          )}
        </span>
      </p>

      {/* Who you are, at a glance: it settles in quietly as the greeting finishes */}
      {currentRole && (
        <p
          className={`ui-typewriter-role ${lightMode ? 'ui-typewriter--light' : 'ui-typewriter--dark'}`}
        >
          {currentRole}
        </p>
      )}

      {/* Cycling professional titles typewriter */}
      <div
        className={`ui-typewriter-cycling ${lightMode ? 'ui-typewriter--light' : 'ui-typewriter--dark'}`}
      >
        {still ? (
          firstRole && (
            <span>
              <span className="prefix-part">{firstRole.prefix}</span>{' '}
              <span className="title-part">{firstRole.title}</span>
            </span>
          )
        ) : (
          <ReactTyped
            strings={fullSentences.map((sentence) => {
              // Find the corresponding data item to get prefix and title
              const dataItem = professionalTitles.find(
                (item) => sentence === `${item.prefix} ${item.title}`
              );
              if (dataItem) {
                return `<span class="prefix-part">${dataItem.prefix}</span> <span class="title-part">${dataItem.title}</span>`;
              }
              return sentence;
            })}
            typeSpeed={8}
            backSpeed={16}
            backDelay={BACK_DELAY_MS}
            startDelay={120} // Start right after the name settles in
            loop={true}
            showCursor={true}
            smartBackspace={true}
            html={true} // Enable HTML parsing for spans
            onBegin={() => {
              // Clear highlighting when new typing begins (during deletion/new typing phase)
              clearHighlightTimers(highlightTimerRef, clearTimerRef);
              updateCurrentPhrase('');
            }}
            onStringTyped={(arrayPos) => {
              const titleOnly = professionalTitles[arrayPos].title;
              scheduleRoleHighlight({
                title: titleOnly,
                updateCurrentPhrase,
                highlightTimerRef,
                clearTimerRef,
              });
            }}
            onDestroy={() => {
              // Clear all timers and highlighting when component unmounts
              clearHighlightTimers(highlightTimerRef, clearTimerRef);
              updateCurrentPhrase('');
            }}
          />
        )}
      </div>
    </div>
  );
};

export default UITypewriter;
