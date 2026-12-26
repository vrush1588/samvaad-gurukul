import { useEffect, useRef, useState } from "react";
import ActionButton from "./ActionButton.jsx";
import StoryScene from "./StoryScene.jsx";
import { TOPICS } from "../data/topics.js";
import { deleteAllStories, deleteStory, loadStories } from "../state/history.js";

const dateFormat = new Intl.DateTimeFormat("en-IN", {
  dateStyle: "medium",
  timeStyle: "short",
});

function getTopic(story) {
  return TOPICS.find(({ id }) => id === story.topic) ?? TOPICS[0];
}

function StoryRow({ story, onOpen }) {
  const topic = getTopic(story);
  return (
    <li>
      <button
        type="button"
        onClick={onOpen}
        className={`flex w-full cursor-pointer flex-col gap-1 rounded-xl border-2 border-transparent p-4 text-left hover:border-primary ${topic.colour}`}
      >
        <span className="text-sm font-bold text-on-surface-variant">
          {topic.label} · {dateFormat.format(story.id)}
        </span>
        <span lang={story.language} className="line-clamp-2 text-lg font-bold">
          {story.opening}
        </span>
        {story.teamName && (
          <span className="text-sm font-semibold">{story.teamName}</span>
        )}
      </button>
    </li>
  );
}

function SavedStory({ story }) {
  return (
    <article className="flex flex-col gap-4">
      <StoryScene topic={getTopic(story).id} stickers={story.stickers} />
      <p className="text-sm font-bold text-on-surface-variant">
        {story.teamName && `${story.teamName} · `}
        {dateFormat.format(story.id)}
      </p>
      <div lang={story.language} className="flex flex-col gap-3 text-lg">
        <p className="font-extrabold text-primary">{story.opening}</p>
        {story.ideas.map((idea, index) => (
          <p key={index} className="font-semibold wrap-anywhere">
            &ldquo;{idea}&rdquo;
          </p>
        ))}
        {story.ending && (
          <p className="rounded-xl bg-marigold-soft p-4 font-bold text-on-marigold-soft">
            {story.ending}
          </p>
        )}
      </div>
    </article>
  );
}

// Only on the page while it is open, so it always reads the latest stories.
export default function HistoryDrawer({ onClose }) {
  const dialogRef = useRef(null);
  const [stories, setStories] = useState(loadStories);
  // Which story is being read. null shows the list.
  const [openId, setOpenId] = useState(null);
  const openStory = stories.find(({ id }) => id === openId);

  // showModal() is the browser's own: it dims the page, keeps the keyboard
  // inside the drawer and closes it with Esc.
  useEffect(() => {
    if (!dialogRef.current.open) dialogRef.current.showModal();
  }, []);

  function closeDrawer() {
    dialogRef.current.close();
  }

  function removeStory() {
    if (!window.confirm("Delete this story? It cannot be brought back.")) return;
    deleteStory(openId);
    setStories(loadStories());
    setOpenId(null);
  }

  function removeAll() {
    if (!window.confirm("Delete all stories? They cannot be brought back.")) return;
    deleteAllStories();
    setStories(loadStories());
  }

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="history-title"
      onClose={onClose}
      // The drawer's own padding is inside the div, so a click on the dialog
      // itself can only be a click on the dimmed page.
      onClick={(event) => {
        if (event.target === dialogRef.current) closeDrawer();
      }}
      className="history-drawer ml-auto h-dvh max-h-none w-full max-w-md bg-white font-winter text-on-surface shadow-xl"
    >
      <div className="flex min-h-full flex-col gap-5 p-6">
        <div className="flex items-center justify-between gap-4">
          <h2 id="history-title" className="text-2xl font-extrabold text-primary">
            Purani kahaniyan
          </h2>
          <button
            type="button"
            aria-label="Close story history"
            onClick={closeDrawer}
            className="flex h-12 w-12 shrink-0 cursor-pointer items-center justify-center rounded-full border-2 border-snow-line text-xl font-bold hover:border-primary"
          >
            ✕
          </button>
        </div>

        {openStory ? (
          <>
            <SavedStory story={openStory} />
            <div className="mt-auto flex flex-wrap justify-between gap-3">
              <ActionButton onClick={() => setOpenId(null)}>
                ← Sab kahaniyan
              </ActionButton>
              <ActionButton onClick={removeStory}>Delete</ActionButton>
            </div>
          </>
        ) : (
          <>
            {stories.length === 0 ? (
              <p className="rounded-xl bg-winter-panel p-6 text-center text-lg font-semibold">
                Abhi koi kahani nahi hai. Story Circle khatam hone par kahani
                yahan dikhegi.
              </p>
            ) : (
              <ul className="flex flex-col gap-3">
                {stories.map((story) => (
                  <StoryRow
                    key={story.id}
                    story={story}
                    onOpen={() => setOpenId(story.id)}
                  />
                ))}
              </ul>
            )}
            <div className="mt-auto flex flex-col gap-3">
              <p className="text-sm font-semibold text-on-surface-variant">
                Saved only in this browser. It does not show which child said
                what. The latest 20 stories are kept.
              </p>
              {stories.length > 0 && (
                <ActionButton onClick={removeAll}>Delete all</ActionButton>
              )}
            </div>
          </>
        )}
      </div>
    </dialog>
  );
}
