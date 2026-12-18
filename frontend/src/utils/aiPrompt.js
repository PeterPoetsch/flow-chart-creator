/**
 * Prompt for an AI chat assistant (ChatGPT, Claude, Gemini, …): attach a picture of a
 * flowchart (photo, whiteboard, screenshot, PDF page) and get JSON that FlowSketch imports.
 */
export const AI_PROMPT_FILENAME = 'flowsketch-image-to-json-prompt.md';

export const AI_PROMPT = `# Convert a flowchart image into FlowSketch JSON

You get an image of a flowchart, process diagram or customer journey (a photo, whiteboard
sketch, screenshot or scan). Convert it into JSON that the FlowSketch editor can import.

## Output

Reply with **one JSON object only**, in a single \`\`\`json code block, with no explanation
before or after it. Use this structure:

\`\`\`json
{
  "name": "Short title of the diagram",
  "nodes": [
    { "id": "n1", "type": "start", "label": "Customer visits shop" },
    { "id": "n2", "type": "step", "label": "Browse products", "description": "Optional extra detail" },
    { "id": "n3", "type": "decision", "label": "Add to cart?" },
    { "id": "n4", "type": "end", "label": "Order placed" },
    { "id": "n5", "type": "end", "label": "Leaves the shop" }
  ],
  "edges": [
    { "from": "n1", "to": "n2" },
    { "from": "n2", "to": "n3" },
    { "from": "n3", "to": "n4", "label": "Yes" },
    { "from": "n3", "to": "n5", "label": "No" }
  ]
}
\`\`\`

## Node types

| type | Use for | Typical shape in the image |
|---|---|---|
| \`start\` | Where the flow begins. No arrows point **into** it. | Rounded pill, oval, circle, "Start" |
| \`step\` | An action, stage, task or touchpoint. | Rectangle, box, sticky note |
| \`decision\` | A question or condition that branches. | Diamond, or any box with "?" and two exits |
| \`end\` | An outcome or end point. No arrows leave it. | Rounded pill, oval, double circle, "End" |

## Rules

1. Create one node for every box or shape, including ones that are only partly visible.
   Ids are short and unique: \`n1\`, \`n2\`, … in reading order (top-left to bottom-right).
2. \`label\` is the text in the shape, written out in full and in its original language.
   Fix obvious handwriting misreadings, but do not translate or summarise. Keep labels
   under about 60 characters; put longer text in \`description\`.
3. Create one edge for every arrow or line, from where it starts to where it points.
   A line without an arrowhead goes in reading direction (left to right, top to bottom).
4. A \`decision\` has at most two outgoing edges, labelled \`"Yes"\` and \`"No"\` (or the
   words written on the arrows, like "Ja" / "Nein"). If it has more than two exits, chain
   several decisions.
5. Arrows may loop back to earlier steps. Never point an edge into a \`start\` node or out
   of an \`end\` node; use \`step\` for such shapes instead.
6. Text on an arrow becomes the edge's \`label\`.
7. Leave out positions, colours and styling: FlowSketch lays the diagram out itself.
8. If something is unreadable, use your best guess and add \`"description": "unclear in source"\`.

Now convert the attached image.
`;
