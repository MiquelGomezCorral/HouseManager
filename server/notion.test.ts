import assert from 'node:assert/strict';
import { test } from 'node:test';
import { parsePageRef } from './notion.ts';

const DATABASE = '43dc7f149ef280fa87bffe83451a2869';
const PAGE = '43dc7f149ef28055a71af6f8604ae1f5';
const DASHED = '43dc7f14-9ef2-8055-a71a-f6f8604ae1f5';

test('a pasted Notion link or id gives the id of the page it shows', () => {
  const cases: [ref: string, id: string | null][] = [
    [
      `https://app.notion.com/p/Plantas-${DATABASE}?p=43dc7f149ef2808f97e7e0f6f5f25f43&pm=s`,
      '43dc7f149ef2808f97e7e0f6f5f25f43',
    ],
    [
      `https://app.notion.com/p/Plantas-${DATABASE}?p=43dc7f149ef280e99ec5e81c10b3f6a4&pm=s`,
      '43dc7f149ef280e99ec5e81c10b3f6a4',
    ],
    [`https://app.notion.com/p/Nepenthes-${PAGE}`, PAGE],
    [`https://www.notion.so/work/Nepenthes-${PAGE}?v=${DATABASE}&source=copy_link#${DATABASE}`, PAGE],
    [`www.notion.so/${PAGE}`, PAGE],
    // A "p" that is not a page id does not hide the one in the path.
    [`https://app.notion.com/p/Nepenthes-${PAGE}?p=2&pm=s`, PAGE],
    [`  ${PAGE}  `, PAGE],
    [DASHED, PAGE],
    [`https://app.notion.com/p/Plantas?v=${DATABASE}`, null],
  ];
  for (const [ref, id] of cases) assert.equal(parsePageRef(ref), id, ref);
});
