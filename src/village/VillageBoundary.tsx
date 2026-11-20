// 라우터 안에 하나만 둔다. 앱 안에서 마을 ↔ 다른 화면을 넘으면 문서를 새로 불러 CSP 범위를 맞춘다 (자세한 이유는 csp.ts).
import { useEffect } from "react";
import { useLocation } from "react-router-dom";
import { crossesVillageBoundary, documentPath } from "./csp";

// location.replace(location.href) 는 안 된다: 주소에 # 이 있으면 브라우저가 '같은 문서 안 이동'으로 보고 다시 받지 않는다.
const reloadDocument = () => window.location.reload();

export function VillageBoundary({ docPath = documentPath(), reload = reloadDocument }: { docPath?: string | null; reload?: () => void }) {
  const { pathname } = useLocation();
  useEffect(() => {
    if (crossesVillageBoundary(docPath, pathname)) reload();
  }, [pathname, docPath, reload]);
  return null;
}
