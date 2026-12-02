import { expect, test } from "bun:test";
import { completions, completionContext, signatureAt } from "../web/completion";
test("completion uses shared builtin signatures and session variables",()=>{
  expect(completions('mea',['measurements']).map(v=>v.value)).toEqual(['mean','meanConfidenceInterval','measurements']);
  expect(completions('boot',[])[0]!.signature).toContain('statistic');
  expect(completions('plotB',[]).map(v=>v.value)).toContain('plotBox');
});
test("completion replaces only the current token and avoids comments and quoted strings",()=>{
  expect(completionContext('x = mea',7)).toEqual({prefix:'mea',start:4,end:7});
  expect(completionContext('disp("mea',9)).toBeUndefined();
  expect(completionContext('% mea',5)).toBeUndefined();
  expect(completionContext('/* mea',6)).toBeUndefined();
  expect(signatureAt('bootstrapCI([1,2], mean,',22)).toContain('resamples');
  expect(signatureAt('median([1,2])',13)).toBeUndefined();
});
