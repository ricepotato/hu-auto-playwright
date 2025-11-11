import { Locator, Page, test } from "@playwright/test";
import dotenv from "dotenv";
import path from "path";

dotenv.config({ path: path.resolve(__dirname, ".env") });

//const WAIT_FOR_VIDEO = true;
const LOGIN_URL = "https://kakaopay.hunet.co.kr/Home";
const CLASSROOM_URL = "https://kakaopay.hunet.co.kr/Classroom/StudyIng";

test("hu-auto", async ({ page }: { page: Page }) => {
  await login(page);

  await page.waitForTimeout(3000);
  await page.goto(CLASSROOM_URL);

  const tbody = page.locator("#content > table > tbody");
  // tbody 내에 tr 순회
  const trCount = await tbody.locator("tr").count();
  for (let i = 0; i <= trCount; i++) {
    const tr = tbody.locator("tr").nth(i);
    const linkLocator = await tr.locator("td.end > a");
    const visible = linkLocator.isVisible();
    if (!visible) {
      console.log(`'학습하기' not found. index: ${i} skip...`);
      continue;
    }

    await linkLocator.click();
    const popup1 = await page.waitForEvent("popup");
    await popup1.waitForTimeout(3000);

    // 로비 진입
    await inLobby(popup1);
  }
});

async function login(page: Page) {
  const USER_ID = process.env.USER_ID || "";
  const USER_PASSWORD = process.env.PASSWORD || "";

  await page.goto(LOGIN_URL);
  await page.getByRole("textbox", { name: "아이디" }).click();
  await page.getByRole("textbox", { name: "아이디" }).fill(USER_ID);
  await page.getByRole("textbox", { name: "비밀번호" }).click();
  await page.getByRole("textbox", { name: "비밀번호" }).fill(USER_PASSWORD);
  await page.getByRole("button", { name: "로그인" }).click();
}

function isLastPage(pageCounter: string): boolean {
  const pageArray = pageCounter.split("/");
  if (pageArray[0] === pageArray[1]) {
    return true;
  } else {
    return false;
  }
}

async function videoInfo(video: Locator) {
  console.log(`video visible: ${await video.isVisible()}`);
  const paused = await video.evaluate((el: HTMLVideoElement) => el.paused);
  const duration = await video.evaluate((el: HTMLVideoElement) => el.duration);
  const currentTime = await video.evaluate(
    (el: HTMLVideoElement) => el.currentTime
  );
  console.log(
    `duration: ${duration}, currentTime: ${currentTime} paused: ${paused}`
  );
}

async function videoEnded(video: Locator) {
  const paused = await video.evaluate((el: HTMLVideoElement) => el.paused);
  if (paused === true) {
    return true;
  } else {
    return false;
  }
}

async function inClassroom(page: Page) {
  await page.waitForTimeout(3000);

  // page.addListener('dialog', dialog => {
  //   console.log(`Dialog message: ${dialog.message()}`);
  //   dialog.accept().catch(() => {});
  // });

  page.on("dialog", (dialog) => dialog.accept());

  const mainFrame = page.locator('frame[name="main"]').contentFrame();
  const player = mainFrame.locator("#player");

  let pageCounter: string = "";

  // player 가 존재하지 않으면 next 버튼 클릭
  let video: Locator | undefined;
  while (true) {
    pageCounter = await mainFrame
      .locator("#footer > div > div.pull-right.btn-animated-wrap > span")
      .innerText();
    console.log(`pageCounter: ${pageCounter}`);
    const lastPage = isLastPage(pageCounter);

    await page.waitForTimeout(5000);
    if (await player.isVisible()) {
      console.log("player is visible. wait...");
      video = mainFrame.locator("video");
      await videoInfo(video);
      // video 종료. 마지막 페이지 이면 팝업 닫음
      if ((await videoEnded(video)) && lastPage) {
        await page.close();
        return;
      }
    } else {
      await mainFrame.getByRole("link", { name: "next >" }).click();
    }
  }
}

async function inLobby(popup1: Page) {
  // 좌측 학습
  await popup1.getByRole("link", { name: "학습", exact: true }).click();
  await popup1.waitForTimeout(3000);
  // 우측 학습하기 눌러서 강의실 팝업
  //await popup1.getByRole('link', { name: '학습하기' }).click();

  const tbody = popup1.locator("#progress_contents > table > tbody");
  // tbody 내에 tr 이 몇개인지 확인
  const trCount = await tbody.locator("tr").count();
  // 1부터 마지막까지 순회

  let popup2: Page | undefined;
  for (let i = 1; i <= trCount; i++) {
    const tr = tbody.locator("tr").nth(i);
    const linkLocator = await tr.locator("td.text-center > a");
    const visible = linkLocator.isVisible();
    if (!visible) {
      console.log(`'학습하기' not found. index: ${i} skip...`);
      continue;
    }

    const buttonText = await linkLocator.innerText();
    if (buttonText === "복습하기") {
      console.log(`'복습하기' found. index: ${i} skip...`);
      continue;
    } else if (buttonText === "학습하기") {
      console.log(`'학습하기' found. index: ${i} click...`);
      await tr.locator("td.text-center > a").click();

      // 강의실 팝업
      popup2 = await popup1.waitForEvent("popup");
      await inClassroom(popup2);
    }
  }
}
