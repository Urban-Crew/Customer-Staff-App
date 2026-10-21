const delay = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export async function mockAddEmail(): Promise<void> {
  await delay(500);
}
