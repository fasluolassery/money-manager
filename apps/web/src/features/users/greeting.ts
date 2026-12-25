/** "Hi Save": the first name only, on Home and the welcome screen (UI.md 9.1). */
export function greeting(name: string): string {
  const firstName = name.trim().split(/\s+/)[0];
  return firstName ? `Hi ${firstName}` : "Hi there";
}
