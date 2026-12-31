// These defaults become shared history, citations or suggestion text. Keep them independent of the
// viewer's interface language. Any text the contributor supplies takes precedence.
export const provenance = {
  edit: "Edit",
  places: {
    reasonSame: (texts: string, place: string) => `Put ${texts} on the map at ${place}`,
    reasonNew: (name: string) => `Add the place ${name}`,
    reasonEdit: (name: string) => `Change the place ${name}`,
    reasonMerge: (drop: string, keep: string) => `Merge the place ${drop} into ${keep}`,
    reasonRemove: (name: string) => `Delete the place ${name}`,
  },
  attachments: {
    removeReason: "Remove an attachment",
    linkReason: (title: string) => `Linked "${title}" to more people`,
  },
  photos: {
    makeMainReason: "Choose the main photo",
    removeReason: "Remove a photo or document",
    updateReason: "Update photo details",
  },
  findings: {
    reason: (id: number | string, finding: string) => `Finding #${id}: ${finding}`,
    noted: "Noted.",
    confirmedBy: (titles: string, finding: string) => `Confirmed by ${titles || "the record"}: ${finding}`,
  },
} as const;
