// ZIP is used only by explicit downloads. Vite also lists the chunk in the opt-in offline pack.
export async function createZip() {
  const { default: JSZip } = await import('jszip')
  return new JSZip()
}
