import { describe, expect, test } from 'bun:test';

import { applyPatch, generateComparison, generatePatch, generateUnifiedDiff } from '../index';

// Ported from odoo-old/addons/html_editor/tests/test_diff_utils.py
// (TestPatchUtils, commit 67611077d3ee).

describe('generatePatch / applyPatch / generateComparison', () => {
  test('new content add line', () => {
    const initialContent = '<p>foo</p><p>baz</p>';
    const newContent = '<p>foo</p><p>bar</p><p>baz</p>';
    const patch = generatePatch(newContent, initialContent);
    expect(patch).toBe('-@3,4');
    expect(applyPatch(newContent, patch)).toBe(initialContent);
    expect(generateComparison(newContent, initialContent)).toBe(
      '<p>foo</p><p><removed>bar</removed></p><p>baz</p>',
    );
  });

  test('new content remove line', () => {
    const initialContent = '<p>foo</p><p>bar</p><p>baz</p>';
    const newContent = '<p>foo</p><p>baz</p>';
    const patch = generatePatch(newContent, initialContent);
    expect(patch).toBe('+@2:<p>bar</p>');
    expect(applyPatch(newContent, patch)).toBe(initialContent);
    expect(generateComparison(newContent, initialContent)).toBe(
      '<p>foo</p><p><added>bar</added></p><p>baz</p>',
    );
  });

  test('new content replace line', () => {
    const initialContent = '<p>foo</p><p>bar</p><p>bor</p><p>bir</p><p>baz</p>';
    const newContent = '<p>foo</p><p>buz</p><p>baz</p>';
    const patch = generatePatch(newContent, initialContent);
    expect(patch).toBe('R@3:<p>bar</p><p>bor</p><p>bir');
    expect(applyPatch(newContent, patch)).toBe(initialContent);
    expect(generateComparison(newContent, initialContent)).toBe(
      '<p>foo</p>' +
        '<p><added>bar</added></p>' +
        '<p><added>bor</added></p>' +
        '<p><added>bir</added><removed>buz</removed></p>' +
        '<p>baz</p>',
    );
  });

  test('new content is falsy', () => {
    const initialContent = '<p>foo</p><p>bar</p>';
    const newContent = '';
    const patch = generatePatch(newContent, initialContent);
    expect(patch).toBe('+@0:<p>foo</p><p>bar</p>');
    expect(applyPatch(newContent, patch)).toBe(initialContent);
    expect(generateComparison(newContent, initialContent)).toBe(
      '<p><added>foo</added></p><p><added>bar</added></p>',
    );
  });

  test('new content is equal', () => {
    expect(generatePatch('<p>foo</p><p>bar</p>', '<p>foo</p><p>bar</p>')).toBe('');
    expect(applyPatch('<p>foo</p><p>bar</p>', '')).toBe('<p>foo</p><p>bar</p>');
    expect(generatePatch('', '')).toBe('');
    expect(applyPatch('', '')).toBe('');
  });

  test('new content multiple operation', () => {
    const initialContent = '<p>foo</p><p>bar</p><p>baz</p><p>buz</p><p>boz</p>';
    const newContent =
      '<p>foo</p><div>new1<b>new2</b>new3</div><p>bar</p><p>baz</p><p>boz</p><p>end</p>';
    const patch = generatePatch(newContent, initialContent);
    expect(patch).toBe('-@3,6\n+@10:<p>buz</p>\n-@13,14');
    expect(applyPatch(newContent, patch)).toBe(initialContent);
    expect(generateComparison(newContent, initialContent)).toBe(
      '<p>foo</p>' +
        '<div><removed>new1</removed>' +
        '<b><removed>new2</removed></b>' +
        '<removed>new3</removed></div>' +
        '<p>bar</p><p>baz</p><p><added>buz</added></p>' +
        '<p>boz</p><p><removed>end</removed></p>',
    );
  });

  test('multiple revision', () => {
    const contents = [
      '<p>foo</p><p>bar</p>',
      '<p>foo</p>',
      '<p>f<b>u</b>i</p><p>baz</p>',
      '<p>fi</p><p>boz</p>',
      '<div><h1>something</h1><p>completely different</p></div>',
      '<p>foo</p><p>boz</p><p>buz</p>',
      '<p>buz</p>',
    ];
    const patches: string[] = [];
    for (let i = 0; i < contents.length - 1; i += 1) {
      patches.push(generatePatch(contents[i + 1], contents[i]));
    }
    patches.reverse();
    let reconstructContent = contents[contents.length - 1];
    for (const patch of patches) {
      reconstructContent = applyPatch(reconstructContent, patch);
    }
    expect(reconstructContent).toBe(contents[0]);
  });

  test('replace tag', () => {
    expect(generateComparison('<code>foo</code>', '<blockquote>foo</blockquote>')).toBe(
      '<blockquote><added>foo</added></blockquote><code><removed>foo</removed></code>',
    );
  });

  test('replace complex', () => {
    const initialContent =
      '<blockquote>foo</blockquote>' +
      '<blockquote>bar</blockquote>' +
      '<blockquote>baz</blockquote>' +
      '<p>---<span>***</span>---</p>' +
      '<blockquote>only content change</blockquote>' +
      '<p>+++<span>~~~</span>+++</p>' +
      '<blockquote>content and tag change</blockquote>' +
      '<p>???<span>===</span>???</p>' +
      '<blockquote>111</blockquote>' +
      '<blockquote>222</blockquote>' +
      '<blockquote>333</blockquote>';
    const newContent =
      '<code>foo</code>' +
      '<code>bar</code>' +
      '<code>baz</code>' +
      '<p>---<span>***</span>---</p>' +
      '<blockquote>lorem ipsum</blockquote>' +
      '<p>+++<span>~~~</span>+++</p>' +
      '<code>dolor sit amet</code>' +
      '<p>???<span>===</span>???</p>' +
      '<blockquote>aaa</blockquote>' +
      '<blockquote>bbb</blockquote>' +
      '<blockquote>ccc</blockquote>';
    expect(generateComparison(newContent, initialContent)).toBe(
      '<blockquote><added>foo</added></blockquote>' +
        '<blockquote><added>bar</added></blockquote>' +
        '<blockquote><added>baz</added></blockquote>' +
        '<code><removed>foo</removed></code>' +
        '<code><removed>bar</removed></code>' +
        '<code><removed>baz</removed></code>' +
        '<p>---<span>***</span>---</p>' +
        '<blockquote><added>only content change</added>' +
        '<removed>lorem ipsum</removed></blockquote>' +
        '<p>+++<span>~~~</span>+++</p>' +
        '<blockquote><added>content and tag change</added></blockquote>' +
        '<code><removed>dolor sit amet</removed></code>' +
        '<p>???<span>===</span>???</p>' +
        '<blockquote><added>111</added><removed>aaa</removed></blockquote>' +
        '<blockquote><added>222</added><removed>bbb</removed></blockquote>' +
        '<blockquote><added>333</added><removed>ccc</removed></blockquote>',
    );
  });

  test('replace tag multiline', () => {
    const initialContent =
      '<blockquote>foo</blockquote>' +
      '<code>bar lorem ipsum dolor</code>' +
      '<blockquote>baz</blockquote>';
    const newContent =
      '<code>foo</code><blockquote>bar lorem ipsum dolor</blockquote><code>baz</code>';
    expect(generateComparison(newContent, initialContent)).toBe(
      '<blockquote><added>foo</added></blockquote>' +
        '<code><added>bar lorem ipsum dolor</added>' +
        '<removed>foo</removed></code>' +
        '<blockquote><added>baz</added>' +
        '<removed>bar lorem ipsum dolor</removed></blockquote>' +
        '<code><removed>baz</removed></code>',
    );
  });

  test('replace nested divs', () => {
    expect(
      generateComparison(
        "<div class='B1'><div class='B2'><i>B</i></div></div>",
        "<div class='A1'><div class='A2'><b>A</b></div></div>",
      ),
    ).toBe(
      "<div class='A1'><div class='A2'>" +
        '<b><added>A</added></b>' +
        '<i><removed>B</removed></i>' +
        '</div></div>',
    );
  });

  test('same tag replace fixer', () => {
    expect(
      generateComparison('<div>X<p><b>B</b></p></div>', '<div><p><b>A</b><b>B</b></p></div>'),
    ).toBe('<div><removed>X</removed><p><b><added>A</added></b><b>B</b></p></div>');
  });

  test('simple removal', () => {
    expect(generateComparison('<div>X<p>A</p></div>', '<div><p>A</p></div>')).toBe(
      '<div><removed>X</removed><p>A</p></div>',
    );
  });

  test('simple addition', () => {
    expect(generateComparison('<div><p>A</p></div>', '<div>X<p>A</p></div>')).toBe(
      '<div><added>X</added><p>A</p></div>',
    );
  });

  test('replace just class', () => {
    expect(generateComparison("<div class='B1'>A</div>", "<div class='A1'>A</div>")).toBe(
      "<div class='A1'>A</div>",
    );
  });

  test('replace twice just class', () => {
    expect(
      generateComparison(
        "<div class='B1'>A</div><p>abc</p><div class='E1'>D</div>",
        "<div class='A1'>A</div><p>abc</p><div class='D1'>D</div>",
      ),
    ).toBe("<div class='A1'>A</div><p>abc</p><div class='D1'>D</div>");
  });

  test('replace with just class', () => {
    expect(
      generateComparison("<p>def</p><div class='B1'>A</div>", "<p>abc</p><div class='A1'>A</div>"),
    ).toBe("<p><added>abc</added><removed>def</removed></p><div class='A1'>A</div>");
  });

  test('replace class and content', () => {
    expect(generateComparison("<div class='B1'>B</div>", "<div class='A1'>A</div>")).toBe(
      "<div class='A1'><added>A</added><removed>B</removed></div>",
    );
  });

  test('replace class and deep content', () => {
    expect(
      generateComparison(
        "<div class='B1'><p><i>B</i></p></div>",
        "<div class='A1'><p><i>A</i></p></div>",
      ),
    ).toBe("<div class='A1'><p><i><added>A</added><removed>B</removed></i></p></div>");
  });

  test('double closing div between repeated content', () => {
    const initialContent =
      "<div data-embedded='wrapper'>" +
      "<div data-embedded-editable='content'>" +
      '<p>repeated</p>' +
      '</div></div>' +
      '<p>repeated</p>';
    expect(generateComparison('<h1><br></h1>', initialContent)).toBe(
      "<div data-embedded='wrapper'>" +
        "<div data-embedded-editable='content'>" +
        '<p><added>repeated</added></p>' +
        '</div></div>' +
        '<p><added>repeated</added></p>' +
        '<h1><br></h1>',
    );
  });
});

describe('generateUnifiedDiff', () => {
  test('marks removed and added lines', () => {
    const diff = generateUnifiedDiff('<p>b</p>', '<p>a</p>');
    expect(diff).toContain('- ');
    expect(diff).toContain('+ ');
    expect(diff).toContain('--- old');
    expect(diff).toContain('+++ new');
  });

  test('is empty when contents are equal', () => {
    expect(generateUnifiedDiff('<p>a</p>', '<p>a</p>')).toBe('');
  });
});
