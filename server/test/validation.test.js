const test = require("node:test"),
  assert = require("node:assert/strict");
function valid(v) {
  return Number.isInteger(Number(v)) && Number(v) >= 40 && Number(v) <= 600;
}
test("glucose value must be a whole number from 40 to 600", () => {
  assert.equal(valid(40), true);
  assert.equal(valid(600), true);
  assert.equal(valid(39), false);
  assert.equal(valid(601), false);
  assert.equal(valid(100.5), false);
});
