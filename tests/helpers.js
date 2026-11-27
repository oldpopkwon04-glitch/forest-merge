// 고정 난수열: 주어진 값을 차례로 돌려주고, 끝나면 처음부터 반복한다.
export function seq(...values) {
  let i = 0;
  return () => values[i++ % values.length];
}
