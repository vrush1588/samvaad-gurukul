import { useRef, useState } from "react";

// Paste the Google Form's long link between the quotes. It looks like
// https://docs.google.com/forms/d/e/.../viewform
// While this is empty, only "npm run dev" shows the card, with a reminder.
// Visitors never see it.
const FEEDBACK_URL =
  "https://docs.google.com/forms/d/e/1FAIpQLSe9tLi7AuKRUYFGoKHT6IWYZ0TIyR7A9bCrwVZOExOGz0AJUA/viewform";

export default function FeedbackCard({ url = FEEDBACK_URL }) {
  const dialogRef = useRef(null);
  // The form is loaded only when someone opens it.
  const [isOpen, setIsOpen] = useState(false);

  if (!url && !import.meta.env.DEV) return null;

  function openForm() {
    setIsOpen(true);
    dialogRef.current.showModal();
  }

  return (
    <section
      aria-label="Feedback"
      className="winter-card flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-snow-line bg-white/90 px-6 py-4 shadow-sm"
    >
      <div>
        <h2 className="text-lg font-extrabold text-primary">
          Tried it? Tell us what you think
        </h2>
        <p className="text-sm text-on-surface-variant">
          For grown-ups. It takes one minute. Please don&rsquo;t write
          children&rsquo;s names.
        </p>
      </div>
      {url ? (
        <button
          type="button"
          onClick={openForm}
          className="min-h-12 cursor-pointer rounded-full bg-primary px-6 font-bold text-on-primary"
        >
          Give feedback
        </button>
      ) : (
        <p className="rounded-xl bg-marigold-soft px-4 py-3 text-sm font-bold text-on-marigold-soft">
          Only you see this: add your Google Form link in FeedbackCard.jsx
        </p>
      )}

      {/* The Escape key closes a dialog too, so onClose does the tidying. */}
      <dialog
        ref={dialogRef}
        aria-label="Feedback form"
        onClose={() => setIsOpen(false)}
        className="m-auto h-[90vh] w-[min(720px,94vw)] overflow-hidden rounded-2xl border-2 border-snow-line bg-white p-0 shadow-xl backdrop:bg-primary/40"
      >
        <div className="flex h-full flex-col">
          <div className="flex items-center justify-between gap-4 border-b border-snow-line px-5 py-3">
            <p className="text-lg font-extrabold text-primary">Feedback</p>
            <button
              type="button"
              onClick={() => dialogRef.current.close()}
              className="min-h-10 cursor-pointer rounded-full border-2 border-primary px-5 font-bold text-primary"
            >
              Close
            </button>
          </div>
          {isOpen && (
            <iframe
              title="Feedback form"
              src={`${url.split("?")[0]}?embedded=true`}
              className="w-full flex-1 border-0"
            />
          )}
        </div>
      </dialog>
    </section>
  );
}
