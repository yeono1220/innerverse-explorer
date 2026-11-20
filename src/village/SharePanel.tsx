// 공유: 이미지 카드(피드 4:5 · 스토리 9:16, 이름 가림 기본) / 공개 링크(이름 표시 기본, 가리기 선택) / 비밀 링크(이름 포함, 암호).
// 무엇이 담기는지 먼저 보여 주고, 암호·링크는 어디에도 보내거나 저장하지 않는다.
import { useEffect, useState } from "react";
import type { VillageModel } from "./analyze";
import { CARD_SIZE, renderShareCard, type CardFormat } from "./card";
import { RELATION, SPECIES, VIBE, fmt, maskName, relationWho, villageName } from "./copy";
import type { P2 } from "./layout";
import { makePassphrase, packPublic, packSecret, passStrength, shareUrl, toWire } from "./share";
import { C, btn } from "./ui";

interface Props {
  model: VillageModel;
  positions: P2[];
  realNames: string[];
  getShot: () => HTMLCanvasElement | null;
}

export function SharePanel({ model, positions, realNames, getShot }: Props) {
  const [format, setFormat] = useState<CardFormat>("feed");
  const [maskImg, setMaskImg] = useState(true);
  const [img, setImg] = useState<{ url: string; blob: Blob } | null>(null);
  const [busy, setBusy] = useState<"img" | "secret" | "public" | null>(null);
  const [pass, setPass] = useState(() => makePassphrase());
  const [secretUrl, setSecretUrl] = useState<string | null>(null);
  const [publicUrl, setPublicUrl] = useState<string | null>(null);
  const [maskPub, setMaskPub] = useState(false);
  const [copied, setCopied] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  useEffect(
    () => () => {
      if (img) URL.revokeObjectURL(img.url);
    },
    [img],
  );

  const makeImage = async () => {
    const shot = getShot();
    if (!shot) {
      setErr("3D 마을이 아직 그려지지 않았어요. 잠시 뒤 다시 눌러 주세요.");
      return;
    }
    setBusy("img");
    setErr(null);
    try {
      const names = maskImg ? realNames.map(maskName) : realNames;
      const blob = await renderShareCard({
        format,
        shot,
        title: villageName(model, maskImg),
        subtitle: `주민 ${model.residents.length}명 · 대화 ${fmt(model.stats.messages)}개 · ${fmt(model.stats.days)}일`,
        vibeLine: `${VIBE[model.vibe].name} · ${VIBE[model.vibe].line}`,
        relations: model.relations.slice(0, 3).map((r) => ({ icon: RELATION[r.kind].icon, title: RELATION[r.kind].title, who: relationWho(r, names) })),
        residents: model.residents.map((r, i) => ({ icon: SPECIES[r.role].icon, name: names[i], species: SPECIES[r.role].name })),
        footer: `대화만 주면 마을이 생겨요 · ${window.location.host}/village`,
      });
      setImg({ url: URL.createObjectURL(blob), blob });
    } catch {
      setErr("이미지를 만들지 못했어요. 잠시 뒤 다시 눌러 주세요.");
    } finally {
      setBusy(null);
    }
  };

  const saveImage = async () => {
    if (!img) return;
    const file = new File([img.blob], `innerverse-village-${format}.png`, { type: "image/png" });
    const nav = navigator as Navigator & { canShare?: (d: ShareData) => boolean };
    if (nav.canShare?.({ files: [file] })) {
      try {
        await navigator.share({ files: [file], title: "우리 마을" });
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

  const makeSecret = async () => {
    setBusy("secret");
    setErr(null);
    try {
      const token = await packSecret(toWire(model, positions, realNames, false), pass);
      setSecretUrl(shareUrl(window.location.origin, token));
    } catch {
      setErr("이 브라우저에서는 암호화를 쓸 수 없어요 (https 주소에서 열어 주세요).");
    } finally {
      setBusy(null);
    }
  };

  const makePublic = async () => {
    setBusy("public");
    setErr(null);
    try {
      const token = await packPublic(toWire(model, positions, maskPub ? realNames.map(maskName) : realNames, maskPub));
      setPublicUrl(shareUrl(window.location.origin, token));
    } catch {
      setErr("링크를 만들지 못했어요.");
    } finally {
      setBusy(null);
    }
  };

  const copy = async (text: string, label: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(label);
      window.setTimeout(() => setCopied(null), 1600);
    } catch {
      setCopied("직접 길게 눌러 복사해 주세요");
    }
  };

  const strength = passStrength(pass);
  const field: React.CSSProperties = { width: "100%", boxSizing: "border-box", background: "#120f26", color: C.text, border: `1px solid ${C.line}`, borderRadius: 10, padding: "8px 10px", fontSize: 12.5, fontFamily: "inherit" };
  const box: React.CSSProperties = { background: "#251f45", borderRadius: 12, padding: "10px 12px", marginBottom: 8 };

  return (
    <div style={{ maxHeight: 300, overflowY: "auto", paddingRight: 2 }}>
      <div style={box}>
        <b style={{ fontSize: 13.5 }}>🖼️ 이미지 카드</b>
        <div style={{ display: "flex", gap: 6, marginTop: 8, flexWrap: "wrap", alignItems: "center" }}>
          {(["feed", "story"] as CardFormat[]).map((f) => (
            <button
              key={f}
              style={btn(format === f)}
              onClick={() => {
                setFormat(f);
                setImg(null);
              }}
            >
              {f === "feed" ? "피드 4:5" : "스토리 9:16"}
            </button>
          ))}
          <label style={{ fontSize: 12.5, color: C.sub, display: "flex", alignItems: "center", gap: 4, marginLeft: 4 }}>
            <input
              type="checkbox"
              checked={maskImg}
              onChange={(e) => {
                setMaskImg(e.target.checked);
                setImg(null);
              }}
            />
            이름 가리기
          </label>
        </div>
        <div style={{ display: "flex", gap: 6, marginTop: 8 }}>
          <button style={{ ...btn(true), flex: 1 }} disabled={busy === "img"} onClick={makeImage}>
            {busy === "img" ? "만드는 중…" : "카드 만들기"}
          </button>
          {img && (
            <button style={{ ...btn(), flex: 1 }} onClick={saveImage}>
              저장·공유
            </button>
          )}
        </div>
        {img && <img src={img.url} alt="공유 카드 미리보기" style={{ width: "100%", maxWidth: 220, aspectRatio: `${CARD_SIZE[format][0]} / ${CARD_SIZE[format][1]}`, borderRadius: 10, marginTop: 8, display: "block" }} />}
      </div>

      <div style={box}>
        <b style={{ fontSize: 13.5 }}>🔗 공개 링크 (암호 없이 바로 열림)</b>
        <div style={{ fontSize: 12, color: C.sub, margin: "4px 0 6px", lineHeight: 1.5 }}>링크를 받은 사람은 누구나 열 수 있어요. 인스타처럼 아무나 보는 곳에 올릴 땐 이름 가리기를 켜 주세요.</div>
        <label style={{ fontSize: 12.5, color: C.sub, display: "flex", alignItems: "center", gap: 4 }}>
          <input
            type="checkbox"
            checked={maskPub}
            onChange={(e) => {
              setMaskPub(e.target.checked);
              setPublicUrl(null);
            }}
          />
          이름·방 이름 가리기
        </label>
        <button style={{ ...btn(true), width: "100%", marginTop: 8 }} disabled={busy === "public"} onClick={makePublic}>
          {busy === "public" ? "만드는 중…" : maskPub ? "이름 가린 공개 링크 만들기" : "공개 링크 만들기"}
        </button>
        {publicUrl && (
          <div style={{ marginTop: 8 }}>
            <input readOnly value={publicUrl} style={field} onFocus={(e) => e.currentTarget.select()} aria-label="공개 링크" />
            <button style={{ ...btn(), width: "100%", marginTop: 6 }} onClick={() => copy(publicUrl, "링크 복사됨")}>
              링크 복사
            </button>
          </div>
        )}
      </div>

      <div style={box}>
        <b style={{ fontSize: 13.5 }}>🔐 비밀 링크 (이름 포함 · 암호 필요)</b>
        <div style={{ fontSize: 12, color: C.sub, margin: "4px 0 6px", lineHeight: 1.5 }}>링크가 방 밖으로 퍼져도 암호 없이는 못 열어요. 링크와 암호를 따로 보내 주세요. 암호를 잃어버리면 아무도(우리도) 열 수 없어요.</div>
        <div style={{ display: "flex", gap: 6 }}>
          <input
            value={pass}
            onChange={(e) => {
              setPass(e.target.value);
              setSecretUrl(null);
            }}
            aria-label="암호"
            autoComplete="off"
            style={field}
          />
          <button
            style={btn()}
            onClick={() => {
              setPass(makePassphrase());
              setSecretUrl(null);
            }}
          >
            새 암호
          </button>
        </div>
        <div style={{ fontSize: 11.5, marginTop: 4, color: strength === "weak" ? "#ffb3c7" : strength === "ok" ? C.gold : "#9ff0c8" }}>
          {strength === "weak" ? "너무 쉬워요 — 8자 이상, 숫자만 쓰지 말기" : strength === "ok" ? "괜찮아요 — 자동 암호가 더 안전해요" : "튼튼해요"}
        </div>
        <button style={{ ...btn(), width: "100%", marginTop: 8 }} disabled={busy === "secret" || strength === "weak"} onClick={makeSecret}>
          {busy === "secret" ? "잠그는 중…" : "비밀 링크 만들기"}
        </button>
        {secretUrl && (
          <div style={{ marginTop: 8 }}>
            <input readOnly value={secretUrl} style={field} onFocus={(e) => e.currentTarget.select()} aria-label="비밀 링크" />
            <div style={{ display: "flex", gap: 6, marginTop: 6 }}>
              <button style={{ ...btn(), flex: 1 }} onClick={() => copy(secretUrl, "링크 복사됨")}>
                링크 복사
              </button>
              <button style={{ ...btn(), flex: 1 }} onClick={() => copy(pass, "암호 복사됨")}>
                암호 복사
              </button>
            </div>
          </div>
        )}
      </div>

      {copied && <div style={{ fontSize: 12.5, color: "#9ff0c8", marginBottom: 6 }}>{copied}</div>}
      {err && <div style={{ fontSize: 12.5, color: "#ffb3c7", marginBottom: 6 }}>{err}</div>}
      <div style={{ fontSize: 11.5, color: C.sub, lineHeight: 1.55 }}>
        링크·카드에 담기는 것: 주민 이름·방 이름(가리기를 켜면 첫 글자만), 생명체 종류, 관계 라벨, 숫자 통계(메시지 수·답장 시간 등). <b style={{ color: C.text }}>담기지 않는 것</b>: 대화 원문, 메시지 시각, 전화번호.
      </div>
    </div>
  );
}
