import MarkdownIt from "markdown-it";
import { describe, expect, it, vi } from "vitest";

import { container } from "../src/index.js";

const markdownIt = new MarkdownIt({ linkify: true }).use(container, {
  name: "test",
});

describe(container, () => {
  it("simple container", () => {
    const testCases = [
      [
        `\
::: test
*content*
:::
`,
        `\
<div class="test">
<p><em>content</em></p>
</div>
`,
      ],
      [
        `\
::: test

*content*

:::
`,
        `\
<div class="test">
<p><em>content</em></p>
</div>
`,
      ],
    ];

    testCases.forEach(([content, expected]) => {
      expect(markdownIt.render(content)).toBe(expected);
    });
  });

  it("should allow block elements in container", () => {
    const content = `\
::: test
### heading

-----------
:::
`;

    expect(markdownIt.render(content)).toBe(
      `\
<div class="test">
<h3>heading</h3>
<hr>
</div>
`,
    );
  });

  it("should allow longer ending marker to close", () => {
    const content = `\
::: test
test
::::

::::: test :::::
  hello world
::::::::::::::::
`;

    expect(markdownIt.render(content)).toBe(
      `\
<div class="test">
<p>test</p>
</div>
<div class="test">
<p>hello world</p>
</div>
`,
    );
  });

  it("support nesting", () => {
    const content = `
::::: test
:::: test
xxx
::::
:::::
`;

    expect(markdownIt.render(content)).toBe(
      `\
<div class="test">
<div class="test">
<p>xxx</p>
</div>
</div>
`,
    );
  });

  it("support deeply nested containers", () => {
    const depth = 200;
    const markdownItDeep = new MarkdownIt({ maxNesting: 10_000 }).use(container, {
      name: "test",
    });
    const content = `${"::: test\n".repeat(depth)}content\n${":::\n".repeat(depth)}`;
    const opening = '<div class="test">\n'.repeat(depth);
    // Every nested container is auto closed by the closing marker of the outermost one, which is
    // the first line that can close a container at this indent; the remaining markers are content.
    const closing = "</div>\n".repeat(depth);
    const remaining = `<p>${Array.from({ length: depth - 1 }, () => ":::").join("\n")}</p>\n`;

    expect(markdownItDeep.render(content)).toBe(`${opening}<p>content</p>\n${closing}${remaining}`);
  });

  it("close nested containers with their own marker length", () => {
    const testCases = [
      [
        `\
::: test
:::: test
content
::::
:::
`,
        `\
<div class="test">
<div class="test">
<p>content</p>
</div>
</div>
<p>:::</p>
`,
      ],
      [
        `\
:::: test
::: test
content
:::
::::
`,
        `\
<div class="test">
<div class="test">
<p>content</p>
</div>
</div>
`,
      ],
    ];

    testCases.forEach(([content, expected]) => {
      expect(markdownIt.render(content)).toBe(expected);
    });
  });

  it("wrong syntax", () => {
    const content = `\
:::: test
this block is closed with 5 markers below

::::: test
auto-closed block

:::::
::::
`;

    expect(markdownIt.render(content)).toBe(
      `\
<div class="test">
<p>this block is closed with 5 markers below</p>
<div class="test">
<p>auto-closed block</p>
</div>
</div>
<p>::::</p>
`,
    );
  });

  it("ending markers must be the same indent", () => {
    const testCases = [
      [
        `\
::: test
content
 :::
:::
`,
        `\
<div class="test">
<p>content
:::</p>
</div>
`,
      ],
      [
        `\
::: test
content
  :::
:::
`,
        `\
<div class="test">
<p>content
:::</p>
</div>
`,
      ],
      [
        `\
::: test
content
   :::
:::
`,
        `\
<div class="test">
<p>content
:::</p>
</div>
`,
      ],
      [
        `\
 ::: test
 content
   :::
 :::
`,
        `\
<div class="test">
<p>content
:::</p>
</div>
`,
      ],
      [
        `\
   ::: test
   content
    :::
   :::
`,
        `\
<div class="test">
<p>content
:::</p>
</div>
`,
      ],
      [
        `\
- ::: test
  text

    text
  
      code block
  :::
`,
        `\
<ul>
<li>
<div class="test">
<p>text</p>
<p>text</p>
<pre><code>code block
</code></pre>
</div>
</li>
</ul>
`,
      ],
    ];

    testCases.forEach(([content, expected]) => {
      expect(markdownIt.render(content)).toBe(expected);
    });
  });

  it("content indent should recalculate from container", () => {
    const testCases = [
      [
        `\
  ::: test
   not a code block

    code block
  :::
`,
        `\
<div class="test">
<p>not a code block</p>
<p>code block</p>
</div>
`,
      ],
    ];

    testCases.forEach(([content, expected]) => {
      expect(markdownIt.render(content)).toBe(expected);
    });
  });

  it("list indentation quirks", () => {
    const testCases = [
      [
        `\
 -  ::: test
    xxx
    yyy
   :::

 -  ::: test
    xxx
   yyy
   :::
`,
        `\
<ul>
<li>
<div class="test">
<p>xxx
yyy</p>
</div>
</li>
</ul>
<p>:::</p>
<ul>
<li>
<div class="test">
<p>xxx</p>
</div>
</li>
</ul>
<p>yyy
:::</p>
`,
      ],
    ];

    testCases.forEach(([content, expected]) => {
      expect(markdownIt.render(content)).toBe(expected);
    });
  });

  it("multi-char marker", () => {
    const markdownItMarker = new MarkdownIt({ linkify: true }).use(container, {
      name: "fox",
      marker: "foo",
      validate: (params) => params === "fox",
    });

    const tokens = markdownItMarker.parse("foofoofoofox\ncontent\nfoofoofoofoo\n", {});

    expect(tokens[0].markup).toBe("foofoofoo");
    expect(tokens[0].info).toBe("fox");
    // close token uses the same markup as opening (stricter than original which used actual closing line content)
    expect(tokens[4].markup).toBe("foofoofoo");
  });

  it("astral marker", () => {
    const markdownItMarker = new MarkdownIt({ linkify: true }).use(container, {
      name: "astro",
      marker: "😀",
    });

    expect(markdownItMarker.render("😀😀😀 astro\ncontent\n😀😀😀\n")).toBe(
      '<div class="astro">\n<p>content</p>\n</div>\n',
    );
  });

  it("should not break code fence", () => {
    const testCases = [
      [
        `\
    ::: test
    content
    :::
`,
        `\
<pre><code>::: test
content
:::
</code></pre>
`,
      ],
    ];

    testCases.forEach(([content, expected]) => {
      expect(markdownIt.render(content)).toBe(expected);
    });
  });

  it("space before name is optional and can be multiple", () => {
    const testCases = [
      [
        `\
::: test
content
:::
`,
        `\
<div class="test">
<p>content</p>
</div>
`,
      ],
      [
        `\
:::test
content
:::
`,
        `\
<div class="test">
<p>content</p>
</div>
`,
      ],
      [
        `\
:::  test
content
:::
`,
        `\
<div class="test">
<p>content</p>
</div>
`,
      ],
      [
        `\
:::   test
content
:::
`,
        `\
<div class="test">
<p>content</p>
</div>
`,
      ],
    ];

    testCases.forEach(([content, expected]) => {
      expect(markdownIt.render(content)).toBe(expected);
    });
  });

  it("allow other params after container name", () => {
    const testCases = [
      [
        `\
::: test param1 param2
content
:::
`,
        `\
<div class="test">
<p>content</p>
</div>
`,
      ],
      [
        `
::: test a=1 b=2
content
:::
`,
        `\
<div class="test">
<p>content</p>
</div>
`,
      ],
      [
        `\
::: test with some spaces and special chars !@#$%^&*()
content
:::
`,
        `\
<div class="test">
<p>content</p>
</div>
`,
      ],
    ];

    testCases.forEach(([content, expected]) => {
      expect(markdownIt.render(content)).toBe(expected);
    });
  });

  it("ending marker can not contain params", () => {
    const testCases = [
      [
        `\
::: test
xxx
::: arg=123
`,
        `\
<div class="test">
<p>xxx
::: arg=123</p>
</div>
`,
      ],
    ];

    testCases.forEach(([content, expected]) => {
      expect(markdownIt.render(content)).toBe(expected);
    });
  });

  it("container name must be a exact word", () => {
    const testCases = [
      [
        `\
::: testtest
xxx
:::
`,
        `\
<p>::: testtest
xxx
:::</p>
`,
      ],
      [
        `\
:::test1
xxx
:::
`,
        `\
<p>:::test1
xxx
:::</p>
`,
      ],
    ];

    testCases.forEach(([content, expected]) => {
      expect(markdownIt.render(content)).toBe(expected);
    });
  });

  it("container should be auto close if it is not closed", () => {
    const testCases = [
      [
        `\
::: test
xxx`,
        `\
<div class="test">
<p>xxx</p>
</div>
`,
      ],
      [
        `\
- ::: test
  xxx
  yyy
`,
        `\
<ul>
<li>
<div class="test">
<p>xxx
yyy</p>
</div>
</li>
</ul>
`,
      ],
    ];

    testCases.forEach(([content, expected]) => {
      expect(markdownIt.render(content)).toBe(expected);
    });
  });

  it("should allow empty container", () => {
    const testCases = [
      [
        `\
::: test
:::
`,
        `\
<div class="test"></div>
`,
      ],
      [
        `\
::: test args
:::
`,
        `\
<div class="test"></div>
`,
      ],
    ];

    testCases.forEach(([content, expected]) => {
      expect(markdownIt.render(content)).toBe(expected);
    });
  });

  it("container should terminate paragraph", () => {
    const testCases = [
      [
        `\
blah blah
::: test
content
:::
`,
        `\
<p>blah blah</p>
<div class="test">
<p>content</p>
</div>
`,
      ],
    ];

    testCases.forEach(([content, expected]) => {
      expect(markdownIt.render(content)).toBe(expected);
    });
  });

  it("negative indent should terminate container", () => {
    const testCases = [
      [
        `\
 ::: test
 content
text
`,

        `\
<div class="test">
<p>content</p>
</div>
<p>text</p>
`,
      ],
      [
        `\
 ::: test
 content
text
 :::
`,

        `\
<div class="test">
<p>content</p>
</div>
<p>text
:::</p>
`,
      ],
    ];

    testCases.forEach(([content, expected]) => {
      expect(markdownIt.render(content)).toBe(expected);
    });
  });

  it("nesting with others", () => {
    const testCases = [
      [
        `\
- ::: test
  - xxx
  :::
`,
        `\
<ul>
<li>
<div class="test">
<ul>
<li>xxx</li>
</ul>
</div>
</li>
</ul>
`,
      ],
      [
        `\
> ::: test
> xxx
>> yyy
> zzz
> :::`,
        `\
<blockquote>
<div class="test">
<p>xxx</p>
<blockquote>
<p>yyy
zzz</p>
</blockquote>
</div>
</blockquote>
`,
      ],
    ];

    testCases.forEach(([content, expected]) => {
      expect(markdownIt.render(content)).toBe(expected);
    });
  });

  it("renderer", () => {
    const markdownItRender = new MarkdownIt({ linkify: true }).use(container, {
      name: "spoiler",
      openRenderer: () => "<details><summary>click me</summary>\n",
      closeRenderer: () => "</details>\n",
    });

    const testCases = [
      [
        "::: spoiler\n*content*\n:::\n",
        "<details><summary>click me</summary>\n<p><em>content</em></p>\n</details>\n",
      ],
    ];

    testCases.forEach(([content, expected]) => {
      expect(markdownItRender.render(content)).toBe(expected);
    });
  });

  it("2 char marker", () => {
    const markdownItMarker = new MarkdownIt({ linkify: true }).use(container, {
      name: "spoiler",
      marker: "->",
    });

    const testCases = [
      [
        "->->-> spoiler\n*content*\n->->->\n",
        '<div class="spoiler">\n<p><em>content</em></p>\n</div>\n',
      ],
    ];

    testCases.forEach(([content, expected]) => {
      expect(markdownItMarker.render(content)).toBe(expected);
    });
  });

  it("marker should not collide with fence", () => {
    const markdownItMarker = new MarkdownIt({ linkify: true }).use(container, {
      name: "spoiler",
      marker: "`",
    });

    const testCases = [
      ["``` spoiler\n*content*\n```\n", '<div class="spoiler">\n<p><em>content</em></p>\n</div>\n'],
      [
        "\n``` not spoiler\n*content*\n```\n",
        '<pre><code class="language-not">*content*\n</code></pre>\n',
      ],
    ];

    testCases.forEach(([content, expected]) => {
      expect(markdownItMarker.render(content)).toBe(expected);
    });
  });

  it('should throw if "name" is not provided', () => {
    expect(() => {
      new MarkdownIt({ linkify: true }).use(container);
    }).toThrow("[@mdit/plugin-container]: 'name' option is required.");
    expect(() => {
      // @ts-expect-error: error in test, missing required "name" option
      new MarkdownIt({ linkify: true }).use(container, {});
    }).toThrow("[@mdit/plugin-container]: 'name' option is required.");
  });

  it("should throw if options is null", () => {
    expect(() => {
      new MarkdownIt({ linkify: true }).use(container, null as never);
    }).toThrow("[@mdit/plugin-container]: 'name' option is required.");
  });

  describe("validator", () => {
    it("should skip rule if return value is falsy", () => {
      const markdownItValidate = new MarkdownIt({ linkify: true }).use(container, {
        name: "name",
        validate: () => false,
      });

      expect(markdownItValidate.render(":::foo\nbar\n:::\n")).toBe("<p>:::foo\nbar\n:::</p>\n");
    });

    it("should accept rule if return value is true", () => {
      const markdownItValidate = new MarkdownIt({ linkify: true }).use(container, {
        name: "name",
        validate: () => true,
      });

      expect(
        markdownItValidate.render(`\
:::foo
bar
:::
`),
      ).toBe(`\
<div class="name">
<p>bar</p>
</div>
`);
    });

    it("rule should call it", () => {
      const spy = vi.fn<() => boolean>();
      const markdownItValidate = new MarkdownIt({ linkify: true }).use(container, {
        name: "name",
        validate: spy,
      });

      markdownItValidate.parse(":\n::\n:::\n::::\n:::::\n", {});

      expect(spy).toHaveBeenCalledTimes(6);
    });

    it("should not trim params", () => {
      const markdownItValidate = new MarkdownIt({ linkify: true }).use(container, {
        name: "name",
        validate: (params) => {
          expect(params).toBe(" \tname ");

          return true;
        },
      });

      markdownItValidate.parse("::: \tname \ncontent\n:::\n", {});
    });

    it("should allow analyze mark", () => {
      const markdownItValidate = new MarkdownIt({ linkify: true }).use(container, {
        name: "name",
        validate: (_, mark) => mark.length >= 4,
      });

      expect(markdownItValidate.render(":::\nfoo\n:::\n")).toBe("<p>:::\nfoo\n:::</p>\n");

      expect(markdownItValidate.render("::::\nfoo\n::::\n")).toBe(
        '<div class="name">\n<p>foo</p>\n</div>\n',
      );
    });
  });
});
