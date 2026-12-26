// Works out where each child sits around Chintu, for any team size.
// Turns go clockwise: the first child is top left, then down the right side,
// then back up the left side.
// Returns { side, top, inset } for each child: top is a percentage, and inset
// is how far from the edge to sit, from 0 to 1. Both follow a circle's curve.
export function getSeats(childCount) {
  const rightCount = Math.floor(childCount / 2);
  const leftCount = childCount - rightCount;

  return Array.from({ length: childCount }, (_, index) => {
    const isRight = index >= 1 && index <= rightCount;
    const seatsOnSide = isRight ? rightCount : leftCount;
    let row = 0;
    if (isRight) row = index - 1;
    else if (index > 0) row = childCount - index;

    const height = (row + 0.5) / seatsOnSide;
    const fromMiddle = height * 2 - 1;
    return {
      side: isRight ? "right" : "left",
      top: height * 100,
      inset: 1 - Math.sqrt(1 - fromMiddle ** 2),
    };
  });
}
