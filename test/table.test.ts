import { expect, test } from "bun:test";
import * as istat from "../src/istat";
import { createEnvironment, evaluate } from "../src/core/parser";

const rows = [{ team: "A", score: 10 }, { team: "B", score: 20 }, { team: "A", score: 30 }];
test("record tables can be grouped and filtered without mutating input", () => {
  expect(istat.filterRows(rows, (row) => row.score > 15)).toEqual([rows[1]!, rows[2]!]);
  expect(istat.groupBy(rows, "team").A).toEqual([rows[0]!, rows[2]!]);
  expect(istat.groupBy([{ team: "__proto__" }], "team")["__proto__"]).toEqual([{ team: "__proto__" }]);
  expect(rows).toHaveLength(3);
  expect(() => istat.groupBy(rows, "missing" as any)).toThrow("missing");
});

test("language table functions accept user-defined predicates", () => {
  const env = createEnvironment();
  env.set("rows", rows);
  evaluate(`filtered = filterRows(rows, highScore); groups = groupBy(rows, "team");
    function keep = highScore(row)
      keep = row.score > 15;
    end`, env);
  expect(env.get("filtered")).toEqual([rows[1]!, rows[2]!]);
  expect(env.get("groups").A).toHaveLength(2);
});
