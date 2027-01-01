import { useState } from 'react';

// Which mark of a chart is looked at, with the pointer, a finger or the keyboard.
export function useMark() {
  const [mark, setMark] = useState(null);
  return { mark, show: setMark, hide: () => setMark(null) };
}

// The same numbers as a table, for everybody who cannot or does not want to read the chart.
export const ChartTable = ({ head, rows }) => (
  <details>
    <summary className="text-sm font-bold text-muted">Show as a table</summary>
    <div className="mt-2 max-h-64 overflow-auto">
      <table className="w-full text-left text-sm font-semibold tabular-nums">
        <thead className="text-muted">
          <tr>
            {head.map((title) => (
              <th key={title} className="py-1 pr-4 font-bold">
                {title}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map(([name, ...cells]) => (
            <tr key={name} className="border-t border-line/50">
              <th scope="row" className="py-1 pr-4 font-semibold">
                {name}
              </th>
              {cells.map((cell, index) => (
                <td key={index} className="py-1 pr-4">
                  {cell}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  </details>
);
