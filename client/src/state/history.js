// Finished stories, kept only in this browser. Nothing here goes to a server.
// Who said what, voices and the teacher's note are never saved.
const STORAGE_KEY = "samvaad-gurukul-stories";
const MAX_STORIES = 20;

function isStory(story) {
  return (
    typeof story?.id === "number" &&
    typeof story.opening === "string" &&
    Array.isArray(story.ideas) &&
    Array.isArray(story.stickers)
  );
}

// Newest first. Empty if nothing is saved or the browser blocks storage.
export function loadStories() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
    return Array.isArray(saved) ? saved.filter(isStory) : [];
  } catch {
    return [];
  }
}

// Returns whether it worked: the browser may be full or block storage.
function write(stories) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(stories));
    return true;
  } catch (error) {
    console.error("Saving story history failed:", error);
    return false;
  }
}

// The same id replaces the earlier copy, so a story that was finished early
// and then continued is still one story.
export function saveStory(story) {
  const others = loadStories().filter(({ id }) => id !== story.id);
  return write([story, ...others].slice(0, MAX_STORIES));
}

export function deleteStory(id) {
  return write(loadStories().filter((story) => story.id !== id));
}

export function deleteAllStories() {
  return write([]);
}
