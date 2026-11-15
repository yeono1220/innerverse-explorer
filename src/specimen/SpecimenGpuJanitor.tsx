// 표본을 그리는 캔버스 안에 하나 넣어 두면, 그 캔버스가 사라질 때 공유 재질·캐시 지오메트리의 GPU 자원을 놓는다.
// (three 는 렌더러마다 재질·지오메트리에 dispose 리스너를 붙이므로, 놓지 않으면 사라진 렌더러가 메모리에 남는다)
import { useEffect } from "react";
import { releaseSpecimenGeometries } from "./build";
import { releaseSpecimenMaterials } from "./materials";

export function SpecimenGpuJanitor() {
  useEffect(
    () => () => {
      releaseSpecimenGeometries();
      releaseSpecimenMaterials();
    },
    [],
  );
  return null;
}
