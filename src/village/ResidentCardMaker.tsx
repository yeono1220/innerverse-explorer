// 주민 칸 안의 "🪪 주민 카드" — 그 주민 생명체 초상 + 뒤에 어둡게 깐 마을 장면으로 9:16 카드를 만든다.
// 이름은 기본으로 가린다(첫 글자만). 실제 대사는 카드에 들어가지 않는다.
import { useEffect, useState } from "react";
import type { VillageModel } from "./analyze";
import { maskName } from "./copy";
import { renderPortrait } from "./portrait";
import { RESIDENT_CARD_SIZE, renderResidentCard, residentCardInput } from "./residentCard";
import { C, btn } from "./ui";

interface Props {
  model: VillageModel;
  index: number;
  realNames: string[];
  /** 화면 전체 '이름 가리기'가 켜졌거나, 친구가 보낸 마을이면 이름을 꼭 가린다 */
  forceMask: boolean;
  loner: boolean;
  getShot: () => HTMLCanvasElement | null;
}

export function ResidentCardMaker({ model, index, realNames, forceMask, loner, getShot }: Props) {
  const [showName, setShowName] = useState(false);
  const [img, setImg] = useState<{ url: string; blob: Blob } | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const reveal = showName && !forceMask;

  useEffect(
    () => () => {
      if (img) URL.revokeObjectURL(img.url);
    },
    [img],
  );
  // 다른 주민을 고르면 이전 카드는 치운다
  useEffect(() => {
    setImg(null);
    setErr(null);
  }, [index]);

  const make = async () => {
    const shot = getShot();
    if (!shot) {
      setErr("3D 마을이 아직 그려지지 않았어요. 잠시 뒤 다시 눌러 주세요.");
      return;
    }
    setBusy(true);
    setErr(null);
    try {
      const names = reveal ? realNames : realNames.map(maskName);
      const r = model.residents[index];
      const portrait = renderPortrait({ role: r.role, second: r.second, hue: r.hue });
      const blob = await renderResidentCard(residentCardInput(model, index, names, { shot, portrait, hideTitle: !reveal, host: window.location.host, loner }));
      setImg({ url: URL.createObjectURL(blob), blob });
    } catch {
      setErr("카드를 만들지 못했어요. 잠시 뒤 다시 눌러 주세요.");
    } finally {
      setBusy(false);
    }
  };

  const save = async () => {
    if (!img) return;
    const file = new File([img.blob], `innerverse-resident-${index + 1}.png`, { type: "image/png" });
    const nav = navigator as Navigator & { canShare?: (d: ShareData) => boolean };
    if (nav.canShare?.({ files: [file] })) {
      try {
        await navigator.share({ files: [file], title: "나는 무슨 생명체?" });
        return;
      } catch {
        /* 사용자가 닫음 → 저장으로 */
      }
    }
    const a = document.createElement("a");
    a.href = img.url;
    a.download = file.name;
    a.click();
  };

  return (
    <div style={{ marginTop: 8, borderTop: `1px solid ${C.line}`, paddingTop: 8 }}>
      <div style={{ display: "flex", gap: 6, alignItems: "center", flexWrap: "wrap" }}>
        <button style={{ ...btn(true), flex: 1 }} disabled={busy} onClick={make}>
          {busy ? "만드는 중…" : "🪪 이 주민 카드 만들기 (스토리 9:16)"}
        </button>
        {img && (
          <button style={btn()} onClick={save}>
            저장·공유
          </button>
        )}
      </div>
      {!forceMask && (
        <label style={{ fontSize: 12, color: C.sub, display: "flex", alignItems: "center", gap: 4, marginTop: 6 }}>
          <input
            type="checkbox"
            checked={showName}
            onChange={(e) => {
              setShowName(e.target.checked);
              setImg(null);
            }}
          />
          이름·방 이름 그대로 넣기 (끄면 첫 글자만)
        </label>
      )}
      {img && <img src={img.url} alt="주민 카드 미리보기" style={{ width: "100%", maxWidth: 180, aspectRatio: `${RESIDENT_CARD_SIZE[0]} / ${RESIDENT_CARD_SIZE[1]}`, borderRadius: 10, marginTop: 8, display: "block" }} />}
      {err && <div style={{ fontSize: 12, color: "#ffb3c7", marginTop: 6 }}>{err}</div>}
      <div style={{ fontSize: 11, color: C.sub, marginTop: 6, lineHeight: 1.5 }}>카드에 담기는 것: 생명체·담당·숫자 통계·이름(기본은 첫 글자만). 실제 대사는 담기지 않아요.</div>
    </div>
  );
}
