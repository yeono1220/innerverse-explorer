// VillageBoundary: 앱 안에서 마을 ↔ 다른 화면을 넘으면 문서를 새로 불러온다 (CSP 는 문서에 붙어 남으므로)
import { fireEvent, render } from "@testing-library/react";
import { MemoryRouter, useNavigate } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";
import { VillageBoundary } from "./VillageBoundary";

function Go({ to }: { to: string }) {
  const navigate = useNavigate();
  return <button onClick={() => navigate(to)}>go {to}</button>;
}

const at = (path: string, docPath: string | null) => {
  const reload = vi.fn();
  const view = render(
    <MemoryRouter initialEntries={[path]}>
      <VillageBoundary docPath={docPath} reload={reload} />
      <Go to="/island" />
      <Go to="/village#v=abc" />
    </MemoryRouter>,
  );
  return { reload, view };
};

describe("VillageBoundary — 마을 경계를 넘으면 문서를 새로 불러온다", () => {
  it("다른 화면에서 받은 문서로 마을을 열면 새로 불러온다 (# 이 있어도, 끝에 / 가 있어도)", () => {
    expect(at("/village", "/home").reload).toHaveBeenCalledTimes(1);
    expect(at("/village#v=abc", "/island").reload).toHaveBeenCalledTimes(1);
    expect(at("/village/", "/").reload).toHaveBeenCalledTimes(1);
  });

  it("마을 문서에서 다른 화면을 열면 새로 불러온다", () => {
    expect(at("/island", "/village").reload).toHaveBeenCalledTimes(1);
  });

  it("같은 범위 안이면 그대로 둔다", () => {
    expect(at("/village", "/village").reload).not.toHaveBeenCalled();
    expect(at("/village#v=abc", "/village/").reload).not.toHaveBeenCalled();
    expect(at("/home", "/island").reload).not.toHaveBeenCalled();
    expect(at("/village", null).reload).not.toHaveBeenCalled();
  });

  it("앱 안에서 이동하다 경계를 넘는 그 순간에 새로 불러온다", () => {
    const out = at("/home", "/home");
    expect(out.reload).not.toHaveBeenCalled();
    fireEvent.click(out.view.getByText("go /island"));
    expect(out.reload).not.toHaveBeenCalled(); // 마을 밖끼리
    fireEvent.click(out.view.getByText("go /village#v=abc"));
    expect(out.reload).toHaveBeenCalledTimes(1); // 마을로 넘어감 (# 포함)
  });
});
