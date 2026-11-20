// 카카오톡 '대화 내보내기' 파일 → 메시지 목록.
// 지원: 윈도우 PC txt · 맥 PC csv · 안드로이드 txt · 아이폰 txt (한국어/영어 설정),
//       여러 파일로 나뉜 내보내기(Talk_…-1.txt, -2.txt), zip 묶음.
// 전부 브라우저 안에서 처리한다. 이 파일은 네트워크를 쓰지 않는다.
// 주의: 정규식에 lookbehind(뒤돌아보기 단언)를 쓰지 않는다 — iOS 16.4 미만 사파리에서 앱 전체가 멈춘다.

export type MsgKind = "text" | "photo" | "video" | "emoticon" | "file" | "link" | "deleted" | "call";

export interface ChatMsg {
  /** 보낸 시각 (기기 현지 시각 기준 epoch ms) */
  t: number;
  who: string;
  text: string;
  kind: MsgKind;
}

export type ChatFormat = "windows" | "mobile" | "csv" | "unknown";

export interface ParsedChat {
  /** 방 이름 (1:1이면 상대 이름, 이름 목록형 단톡방이면 null) */
  title: string | null;
  /** 오픈채팅 제목 뒤 숫자·이름 목록에서 짐작한 인원 */
  memberHint: number | null;
  format: ChatFormat;
  messages: ChatMsg[];
  /** 건너뛴 시스템 줄 (입장·퇴장·초대 등) */
  systemLines: number;
}

// ───────── 줄 형식 ─────────
const RE_TITLE = /^(.*?)\s*님과\s*카카오톡\s*대화\s*$/;
const RE_TITLE_EN = /^(?:KakaoTalk\s+)?(?:Chats?|Talk)\s+with\s+(.+?)\s*$/i;
const RE_SAVED = /^(?:저장한\s*날짜|Date\s+Saved)\s*:/i;

// 윈도우 PC: --------------- 2024년 1월 15일 월요일 --------------- / [이름] [오후 2:15] 내용
const RE_WIN_DATE_KO = /^-{4,}\s*(\d{4})년\s*(\d{1,2})월\s*(\d{1,2})일.*?-{4,}\s*$/;
const RE_WIN_DATE_EN = /^-{4,}\s*(?:[A-Za-z]+,\s*)?([A-Za-z]{3,9})\.?\s+(\d{1,2}),\s*(\d{4})\s*-{4,}\s*$/;
const RE_WIN_MSG = /^\[(.+?)\] \[(?:(오전|오후) ?)?(\d{1,2}):(\d{2})(?: ?([AaPp][Mm]))?\] ?(.*)$/;

// 모바일: 2024년 1월 15일 오후 2:15, 이름 : 내용 (안드로이드) / 2024. 1. 15. 오후 2:15, 이름 : 내용 (아이폰)
const RE_MOB_KO = /^(\d{4})(?:년|\.)\s*(\d{1,2})(?:월|\.)\s*(\d{1,2})(?:일|\.)\s*(?:(오전|오후)\s*)?(\d{1,2}):(\d{2})(?::\d{2})?,\s?(.*)$/;
// 영어: January 15, 2024, 2:15 PM, John : Hi (안드로이드) / Dec 31, 2014 at 19:12, John : hi (아이폰)
const RE_MOB_EN = /^([A-Za-z]{3,9})\.?\s+(\d{1,2}),\s*(\d{4}),?\s+(?:at\s+)?(\d{1,2}):(\d{2})(?:\s?([AaPp][Mm]))?[,:]\s?(.*)$/;
// 옛 아이폰: 날짜 구분선 + "오후 8:36, 이름 : 내용"
const RE_MOB_TIME = /^(오전|오후)\s*(\d{1,2}):(\d{2}),\s?(.*)$/;
// 날짜 구분선: 2024년 3월 14일 목요일 (아이폰) / 2026년 4월 24일 오후 8:56 (안드로이드, 쉼표 없음)
const RE_DATE_KO = /^(\d{4})년\s*(\d{1,2})월\s*(\d{1,2})일(?:\s*[월화수목금토일]요일)?(?:\s*(?:오전|오후)\s*\d{1,2}:\d{2})?\s*$/;
const RE_DATE_EN = /^(?:[A-Za-z]+,\s*)?([A-Za-z]{3,9})\.?\s+(\d{1,2}),\s*(\d{4})\s*$/;

/** 이름·시각 없이 끼어드는 시스템 줄 (윈도우 PC 형식) */
const RE_SYSTEM =
  /님이\s?(?:들어왔습니다|나갔습니다|퇴장했습니다|퇴장하셨습니다)\.?\s*$|님을\s?(?:초대하였습니다|초대했습니다|내보냈습니다)\.?\s*$|님이\s.+님을\s?초대(?:하였|했)습니다\.?\s*$|(?:joined|left) this chatroom\.?\s*$|invited .+ (?:to this chatroom|and)\.?\s*$|채팅방\s?관리자가|방장이\s|메시지가 가려졌습니다|^(?:메시지가 삭제되었습니다|삭제된 메시지입니다)\.?\s*$/;

const MONTHS: Record<string, number> = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12 };
const monthOf = (s: string) => MONTHS[s.slice(0, 3).toLowerCase()] ?? 0;

function hour24(h: number, ko?: string, en?: string): number {
  const pm = ko === "오후" || (!!en && en.toLowerCase() === "pm");
  const am = ko === "오전" || (!!en && en.toLowerCase() === "am");
  if (!pm && !am) return h;
  if (h === 12) return pm ? 12 : 0;
  return pm ? h + 12 : h;
}

export function kindOf(text: string): MsgKind {
  const s = text.trim();
  if (/^(?:사진|Photos?)(?:\s?\d+\s?(?:장|개)?)?$/i.test(s) || /^\S+\.(?:jpe?g|png|gif|heic|webp)$/i.test(s)) return "photo";
  if (/^(?:동영상|Videos?)$/i.test(s) || /^\S+\.(?:mp4|mov|avi|m4v)$/i.test(s)) return "video";
  if (/^\(?(?:이모티콘|Emoticons?)\)?$/i.test(s)) return "emoticon";
  if (/^(?:삭제된 메시지입니다|메시지가 삭제되었습니다|This message (?:was|has been) deleted)\.?$/i.test(s)) return "deleted";
  if (/^(?:파일|File)\s?[:：]/i.test(s)) return "file";
  if (/^(?:보이스톡|페이스톡|라이브톡|음성메시지|Voice\s?Talk|Face\s?Talk|Voice message)/i.test(s)) return "call";
  if (/https?:\/\/\S/i.test(s)) return "link";
  return "text";
}

// ───────── 형식 판별 ─────────
function detect(lines: string[]): ChatFormat {
  let win = 0;
  let mob = 0;
  let seen = 0;
  for (const raw of lines) {
    const line = raw.trim();
    if (!line) continue;
    if (/^Date,User,Message/i.test(line)) return "csv";
    if (RE_WIN_MSG.test(line) || RE_WIN_DATE_KO.test(line) || RE_WIN_DATE_EN.test(line)) win++;
    else if (RE_MOB_KO.test(line) || RE_MOB_EN.test(line) || RE_MOB_TIME.test(line)) mob++;
    if (++seen > 400) break;
  }
  if (!win && !mob) return "unknown";
  return win >= mob ? "windows" : "mobile";
}

function readTitle(line: string): { title: string | null; memberHint: number | null } | null {
  const m = RE_TITLE.exec(line) ?? RE_TITLE_EN.exec(line);
  if (!m) return null;
  let t = m[1].trim();
  if (t.includes(",")) return { title: null, memberHint: t.split(",").filter((s) => s.trim()).length + 1 };
  let hint: number | null = null;
  const num = /^(.*\S)\s+(\d{1,5})$/.exec(t); // 오픈채팅: "방이름 2716"
  if (num) {
    t = num[1];
    hint = Number(num[2]);
  }
  return { title: t || null, memberHint: hint };
}

// ───────── CSV (맥 PC) ─────────
/** RFC 4180 — 따옴표 안의 줄바꿈과 "" 를 처리한다 */
export function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let q = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (q) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i++;
        } else q = false;
      } else field += ch;
    } else if (ch === '"') q = true;
    else if (ch === ",") {
      row.push(field);
      field = "";
    } else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && text[i + 1] === "\n") i++;
      row.push(field);
      rows.push(row);
      row = [];
      field = "";
    } else field += ch;
  }
  if (field || row.length) {
    row.push(field);
    rows.push(row);
  }
  return rows;
}

const RE_CSV_DATE = /^(\d{4})-(\d{1,2})-(\d{1,2})[ T](\d{1,2}):(\d{2})(?::(\d{2}))?/;

// ───────── 본문 ─────────
export function parseKakao(raw: string): ParsedChat {
  const text = raw.charCodeAt(0) === 0xfeff ? raw.slice(1) : raw; // BOM
  const lines = text.split(/\r?\n/);
  const format = detect(lines);
  const out: ChatMsg[] = [];
  let title: string | null = null;
  let memberHint: number | null = null;
  let titleSeen = false;
  let systemLines = 0;

  const take = (line: string): boolean => {
    const t = readTitle(line);
    if (t) {
      if (!titleSeen) {
        title = t.title;
        memberHint = t.memberHint;
        titleSeen = true;
      }
      return true;
    }
    return RE_SAVED.test(line);
  };

  if (format === "csv") {
    const rows = parseCsv(text);
    for (const r of rows.slice(1)) {
      const [d, who = "", msg = ""] = r;
      const m = RE_CSV_DATE.exec(d ?? "");
      if (!m) continue;
      if (!who.trim()) {
        systemLines++;
        continue;
      }
      const t = new Date(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], m[6] ? +m[6] : 0).getTime();
      out.push({ t, who: who.trim(), text: msg, kind: "text" });
    }
  } else if (format !== "unknown") {
    let y = 2000;
    let mo = 1;
    let d = 1;
    let cur: ChatMsg | null = null;
    const push = (yy: number, mm: number, dd: number, h: number, mi: number, rest: string) => {
      const k = rest.indexOf(" : ");
      const who = k > 0 ? rest.slice(0, k).trim() : "";
      if (!who) {
        systemLines++;
        cur = null;
        return;
      }
      cur = { t: new Date(yy, mm - 1, dd, h, mi).getTime(), who, text: rest.slice(k + 3), kind: "text" };
      out.push(cur);
    };

    for (const rawLine of lines) {
      const line = rawLine.replace(/\s+$/, "");
      if (!line) {
        if (cur) cur.text += "\n";
        continue;
      }
      let m: RegExpExecArray | null;
      if (format === "windows") {
        if ((m = RE_WIN_MSG.exec(line))) {
          const who = m[1].trim();
          cur = { t: new Date(y, mo - 1, d, hour24(+m[3], m[2], m[5]), +m[4]).getTime(), who, text: m[6], kind: "text" };
          out.push(cur);
        } else if ((m = RE_WIN_DATE_KO.exec(line))) {
          [y, mo, d] = [+m[1], +m[2], +m[3]];
          cur = null;
        } else if ((m = RE_WIN_DATE_EN.exec(line)) && monthOf(m[1])) {
          [y, mo, d] = [+m[3], monthOf(m[1]), +m[2]];
          cur = null;
        } else if (take(line)) {
          cur = null;
        } else if (line.length < 140 && RE_SYSTEM.test(line)) {
          systemLines++;
          cur = null;
        } else if (cur) cur.text += `\n${line}`;
      } else {
        if ((m = RE_MOB_KO.exec(line))) {
          [y, mo, d] = [+m[1], +m[2], +m[3]];
          push(y, mo, d, hour24(+m[5], m[4]), +m[6], m[7]);
        } else if ((m = RE_MOB_EN.exec(line)) && monthOf(m[1])) {
          [y, mo, d] = [+m[3], monthOf(m[1]), +m[2]];
          push(y, mo, d, hour24(+m[4], undefined, m[6]), +m[5], m[7]);
        } else if ((m = RE_MOB_TIME.exec(line))) {
          push(y, mo, d, hour24(+m[2], m[1]), +m[3], m[4]);
        } else if (take(line)) {
          cur = null;
        } else if ((m = RE_DATE_KO.exec(line))) {
          [y, mo, d] = [+m[1], +m[2], +m[3]];
          cur = null;
        } else if ((m = RE_DATE_EN.exec(line)) && monthOf(m[1])) {
          [y, mo, d] = [+m[3], monthOf(m[1]), +m[2]];
          cur = null;
        } else if (line.length < 140 && RE_SYSTEM.test(line)) {
          systemLines++;
          cur = null;
        } else if (cur) cur.text += `\n${line}`;
      }
    }
  }

  for (const m of out) {
    m.text = m.text.replace(/\s+$/, "");
    m.kind = kindOf(m.text);
  }
  // 나뉜 파일을 순서 없이 올려도 시간순으로 (안정 정렬이라 같은 분의 메시지 순서는 그대로)
  out.sort((a, b) => a.t - b.t);
  return { title, memberHint, format, messages: out, systemLines };
}

// ───────── 파일 읽기 ─────────
/** 바이트 → 글자. UTF-8(BOM 포함)이 기본, UTF-16 BOM 과 옛 EUC-KR 파일도 받아 준다. */
export function decodeChatBytes(bytes: Uint8Array): string {
  if (bytes[0] === 0xff && bytes[1] === 0xfe) return new TextDecoder("utf-16le").decode(bytes);
  if (bytes[0] === 0xfe && bytes[1] === 0xff) return new TextDecoder("utf-16be").decode(bytes);
  const utf8 = new TextDecoder("utf-8").decode(bytes);
  let bad = 0; // 깨진 글자(U+FFFD) 수
  for (let i = 0; i < Math.min(utf8.length, 6000); i++) if (utf8.charCodeAt(i) === 0xfffd) bad++;
  if (bad > 8) {
    try {
      return new TextDecoder("euc-kr").decode(bytes);
    } catch {
      /* 이 브라우저는 EUC-KR 을 모른다 → UTF-8 그대로 */
    }
  }
  return utf8;
}

async function inflateRaw(data: Uint8Array): Promise<Uint8Array> {
  const stream = new Blob([data as BlobPart]).stream().pipeThrough(new DecompressionStream("deflate-raw"));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

export interface ZipText {
  name: string;
  bytes: Uint8Array;
}

/** zip 안의 .txt/.csv 만 꺼낸다 (사진·동영상은 열지 않음). 압축 해제는 브라우저 내장 DecompressionStream. */
export async function unzipTexts(bytes: Uint8Array, maxTotal = 200 * 1024 * 1024): Promise<ZipText[]> {
  const dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let eocd = -1;
  for (let i = bytes.length - 22; i >= Math.max(0, bytes.length - 65557); i--) {
    if (dv.getUint32(i, true) === 0x06054b50) {
      eocd = i;
      break;
    }
  }
  if (eocd < 0) throw new Error("zip 형식이 아니에요");
  const entries = dv.getUint16(eocd + 10, true);
  let p = dv.getUint32(eocd + 16, true);
  const out: ZipText[] = [];
  let total = 0;
  for (let e = 0; e < entries && p + 46 <= bytes.length; e++) {
    if (dv.getUint32(p, true) !== 0x02014b50) break;
    const flags = dv.getUint16(p + 8, true);
    const method = dv.getUint16(p + 10, true);
    const comp = dv.getUint32(p + 20, true);
    const size = dv.getUint32(p + 24, true);
    const nameLen = dv.getUint16(p + 28, true);
    const extraLen = dv.getUint16(p + 30, true);
    const commentLen = dv.getUint16(p + 32, true);
    const local = dv.getUint32(p + 42, true);
    const nameBytes = bytes.subarray(p + 46, p + 46 + nameLen);
    const name = new TextDecoder(flags & 0x800 ? "utf-8" : "latin1").decode(nameBytes);
    p += 46 + nameLen + extraLen + commentLen;
    if (!/\.(?:txt|csv)$/i.test(name) || name.startsWith("__MACOSX/")) continue;
    total += size;
    if (total > maxTotal) throw new Error("zip 이 너무 커요");
    if (dv.getUint32(local, true) !== 0x04034b50) continue;
    const start = local + 30 + dv.getUint16(local + 26, true) + dv.getUint16(local + 28, true);
    const data = bytes.subarray(start, start + comp);
    if (method === 0) out.push({ name, bytes: data });
    else if (method === 8) {
      if (typeof DecompressionStream === "undefined") throw new Error("이 브라우저는 zip 을 못 열어요. 압축을 풀어 txt 를 올려 주세요");
      out.push({ name, bytes: await inflateRaw(data) });
    }
  }
  return out;
}

/** 고른 파일들(txt·csv·zip) → 하나의 글. 나뉜 내보내기는 파일 이름순으로 잇는다. */
export async function readChatFiles(files: { name: string; arrayBuffer(): Promise<ArrayBuffer> }[]): Promise<string> {
  const parts: ZipText[] = [];
  for (const f of files) {
    const bytes = new Uint8Array(await f.arrayBuffer());
    const isZip = bytes[0] === 0x50 && bytes[1] === 0x4b && bytes[2] === 0x03 && bytes[3] === 0x04;
    if (isZip || /\.zip$/i.test(f.name)) parts.push(...(await unzipTexts(bytes)));
    else parts.push({ name: f.name, bytes });
  }
  parts.sort((a, b) => a.name.localeCompare(b.name, "en", { numeric: true }));
  return parts.map((p) => decodeChatBytes(p.bytes)).join("\n");
}
