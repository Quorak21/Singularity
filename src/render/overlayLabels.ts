export function hidePooledLabels(
  labels: ReadonlyArray<{ visible: boolean } | undefined>,
): void {
  for (let i = 0; i < labels.length; i += 1) {
    const label = labels[i];
    if (label) {
      label.visible = false;
    }
  }
}
