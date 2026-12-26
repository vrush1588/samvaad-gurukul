// Shows the whole picture inside the card, whatever shape the space is.
// A soft, blurred copy behind it fills any gap at the sides.
export default function CardPicture({ image, alt = "" }) {
  return (
    <span className="relative min-h-40 w-full flex-1 overflow-hidden max-lg:aspect-video max-lg:min-h-0 max-lg:flex-none rounded-xl border-2 border-white shadow-sm">
      <img
        src={image}
        alt=""
        className="winter-picture absolute inset-0 h-full w-full object-cover blur-lg"
      />
      <img
        src={image}
        alt={alt}
        className="picture-fade absolute inset-0 mx-auto h-full w-auto max-w-full object-contain"
      />
    </span>
  );
}
