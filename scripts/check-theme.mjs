import assert from "node:assert/strict";

export async function assertDarkOnly(page) {
  await page.locator("main h1").waitFor();
  const scheme = await page.evaluate(() => {
    const root = getComputedStyle(document.documentElement);
    return [root.colorScheme, root.backgroundColor];
  });
  assert.deepEqual(scheme, ["dark", "rgb(16, 25, 35)"]);
  assert.equal(
    await page.getByRole("button", { name: /深色|淺色/ }).count(),
    0,
  );
}
