// The little Markdown that language models like to write: bold, italics, code, lists and titles.
// Everything becomes React text, so nothing in it can turn into HTML. Links keep only their words,
// because a model may have been talked into them.
const MARKS = /\*\*(.+?)\*\*|__(.+?)__|`([^`]+)`|\*([^\s*][^*]*)\*|\[([^\]]+)\]\([^)\s]*\)/g;
const BULLET = /^\s*[-*•]\s+(.*)$/;
const NUMBER = /^\s*\d+[.)]\s+(.*)$/;
const TITLE = /^\s*#{1,6}\s+(.*)$/;

function Inline({ text }) {
  const parts = [];
  let at = 0;
  for (const match of text.matchAll(MARKS)) {
    const [whole, bold, strong, code, italic, link] = match;
    const key = match.index;
    parts.push(text.slice(at, key));
    if (bold ?? strong) parts.push(<strong key={key}>{bold ?? strong}</strong>);
    else if (code) parts.push(<code key={key}>{code}</code>);
    else if (italic) parts.push(<em key={key}>{italic}</em>);
    else parts.push(link);
    at = key + whole.length;
  }
  return [...parts, text.slice(at)];
}

// Lines of the same kind that follow each other belong together.
function toBlocks(text) {
  const blocks = [];
  for (const line of text.split('\n')) {
    const [type, content] = BULLET.test(line)
      ? ['ul', line.match(BULLET)[1]]
      : NUMBER.test(line)
        ? ['ol', line.match(NUMBER)[1]]
        : TITLE.test(line)
          ? ['title', line.match(TITLE)[1]]
          : ['p', line];
    const last = blocks.at(-1);
    if (type === 'p' && !content.trim()) blocks.push({ type: 'gap' });
    else if (last?.type === type && type !== 'title') last.lines.push(content);
    else blocks.push({ type, lines: [content] });
  }
  return blocks.filter(({ type }) => type !== 'gap');
}

const LISTS = { ul: 'list-disc', ol: 'list-decimal' };

export function RichText({ text }) {
  return (
    <div className="flex flex-col gap-2 break-words [&_strong]:font-extrabold">
      {toBlocks(text).map(({ type: Type, lines }, index) =>
        LISTS[Type] ? (
          <Type key={index} className={`${LISTS[Type]} flex flex-col gap-1 pl-5 marker:text-star`}>
            {lines.map((line, row) => (
              <li key={row}>
                <Inline text={line} />
              </li>
            ))}
          </Type>
        ) : (
          <p
            key={index}
            className={`whitespace-pre-line ${Type === 'title' ? 'font-extrabold' : ''}`}
          >
            <Inline text={lines.join('\n')} />
          </p>
        ),
      )}
    </div>
  );
}
