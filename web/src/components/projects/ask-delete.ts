import { askConfirm } from "@/components/app/confirm-dialog";

/** Asked the same way wherever a project can be deleted: what goes with it, that there's no undo, and the gentler choice. */
export const askDeleteProject = (title: string, signed: number, isPrivate = false) =>
  askConfirm({
    title: `Delete ${title}?`, confirmLabel: "Delete project", danger: true,
    body: `${signed > 1 ? `Its ${signed} signed results go too, with its updates, photos and files.` : signed ? "Its signed result goes too, with its updates, photos and files." : "Its updates, photos and files go too."} This can't be undone.${isPrivate ? "" : " To keep it but hide it, make it private instead."}`,
  });
