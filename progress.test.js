const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");

const html = fs.readFileSync("index.html", "utf8");
const script = html
  .match(/<script>([\s\S]*?)<\/script>/)[1]
  .replace(/setInterval\(updateCountdown, 1000\);\s*render\(\);\s*$/, "");

const elements = {};
const context = vm.createContext({
  console,
  Date,
  Math,
  Number,
  Object,
  Array,
  JSON,
  encodeURIComponent,
  unescape,
  btoa,
  localStorage: {
    getItem: () => null,
    setItem: () => {}
  },
  document: {
    getElementById: id => elements[id] || null,
    querySelectorAll: () => [],
    body: {style: {}}
  }
});

vm.runInContext(script, context);

const checkpointCounts = Array.from(vm.runInContext(`[
  disciplines["Работа с нейроинтерфейсами"].length,
  disciplines["Теория надежности"].length,
  disciplines["Информационная безопасность"].length
]`, context));
assert.deepEqual(checkpointCounts, [7, 7, 7]);

for (const groupName of ["disciplines", "diploma"]) {
  vm.runInContext(`globalThis.actualGroup = ${groupName}`, context);

  for (const [discipline, checkpoints] of Object.entries(context.actualGroup)) {
    const encodedName = JSON.stringify(discipline);
    const disciplineId = vm.runInContext(`makeId(${encodedName})`, context);

    checkpoints.forEach((checkpoint, index) => {
      elements[`${disciplineId}-${index}`] = {checked: false};
    });

    checkpoints.forEach((checkpoint, index) => {
      const checkbox = elements[`${disciplineId}-${index}`];
      checkbox.checked = true;
      const progress = vm.runInContext(
        "calculateGroupProgress(actualGroup).percent",
        context
      );
      assert(Number.isFinite(progress));
      assert(progress > 0, `${discipline}: пункт ${index + 1} не влияет на прогресс`);
      checkbox.checked = false;
    });
  }
}

vm.runInContext(`globalThis.testGroup = {
  "Тест": [
    {label: "Обычная"},
    {label: "Важная", weight: 3}
  ]
}`, context);

const baseId = vm.runInContext('makeId("Тест")', context);
elements[`${baseId}-0`] = {checked: true};
elements[`${baseId}-1`] = {checked: false};

let result = vm.runInContext("calculateGroupProgress(testGroup)", context);
assert.equal(result.percent, 25);

elements[`${baseId}-0`].checked = false;
elements[`${baseId}-1`].checked = true;
result = vm.runInContext("calculateGroupProgress(testGroup)", context);
assert.equal(result.percent, 75);

const universityBefore = ((6 + (25 / 100) * 0.25) / 8) * 100;
const universityAfter = ((6 + (75 / 100) * 0.25) / 8) * 100;
assert(universityAfter > universityBefore);

console.log("Все проверки прогресса пройдены.");
