"""Hide children's personal details in an essay before it goes to the AI marker.

Off by default (``ASEAN_ACADEMY_ESSAY_REDACTION_ENABLED``). When on, the essay text the
marker receives has names, phone numbers, emails, addresses, school names, ID numbers and
social handles swapped for numbered tags such as ``[NAME_1]`` or ``[SCHOOL_1]``. The same
person always gets the same tag, so the marker can still follow the story.

The tags are put back into the feedback before it is validated and stored. That is safe:
the child's own words are shown only to the child (and their parent), and the original
details never left our server. Quotes must be restored anyway, because the validator checks
every quote against the stored essay.

Two layers:

1. This module, always (pure Python, no extra packages, about 1 MB of memory): regex
   patterns for Indonesian and Singapore formats, a list of common Indonesian given names,
   cue words ("nama saya", "my friend", "Bu", "Pak") and the child's own account name.
2. Optional: a self-hosted Presidio analyzer (``ASEAN_ACADEMY_ESSAY_PRESIDIO_URL``) for
   names with no cue. Its PERSON, PHONE_NUMBER and EMAIL_ADDRESS results are added. If the
   service is down, layer 1 still runs and the essay is still marked.

Nothing here logs essay text; the result carries counts only for metrics.
"""

from __future__ import annotations

import json
import re
from collections.abc import Callable, Iterable
from dataclasses import dataclass, field
from typing import Any
from urllib.request import Request, urlopen

# -- kinds and tags --------------------------------------------------------------------

NAME = "NAME"
PHONE = "PHONE"
EMAIL = "EMAIL"
ADDRESS = "ADDRESS"
SCHOOL = "SCHOOL"
ID_NUMBER = "ID"
HANDLE = "HANDLE"

# When two findings overlap the longer wins; on a tie the higher number wins.
_PRIORITY = {EMAIL: 7, PHONE: 6, ID_NUMBER: 5, HANDLE: 4, ADDRESS: 3, SCHOOL: 2, NAME: 1}

TAG_PATTERN = re.compile(r"\[\s*(NAME|PHONE|EMAIL|ADDRESS|SCHOOL|ID|HANDLE)[ _-]?(\d{1,3})\s*\]")

# -- patterns --------------------------------------------------------------------------

_EMAIL = re.compile(r"[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)+")
# +62 / 62 / 0 then 8xx mobile, or Jakarta-style landline; Singapore +65 8 digits.
_PHONE = re.compile(
    r"(?<![\w+])(?:"
    r"(?:\+?62|0)[\s.-]?8\d{1,2}(?:[\s.-]?\d{2,4}){2,4}"  # Indonesian mobile
    r"|(?:\+?62|0)[\s.-]?\(?\d{2,3}\)?[\s.-]?\d{3,4}[\s.-]?\d{3,4}"  # Indonesian landline
    r"|\+?65[\s.-]?[3689]\d{3}[\s.-]?\d{4}"  # Singapore
    r"|(?<![\d.,])(?<!\d\s)[3689]\d{3}[\s-]\d{4}(?![\s-]?\d|[.,]\d)"  # Singapore without country code
    r")(?!\w)"
)
# NIK (16 digits), NISN (10), KK, passport-like and any long digit run (8+).
_ID_NUMBER = re.compile(r"(?<![\w.,])(?:\d[\s-]?){8,20}\d(?!\w|[.,]\d)")
_SG_NRIC = re.compile(r"\b[STFGM]\d{7}[A-Z]\b")
_HANDLE = re.compile(r"(?<![\w@])@[A-Za-z0-9_.]{3,30}\b")

_CAP = r"[A-Z][a-zA-Z'’-]+"
# A capitalised word that is not the start of a house number ("No. 17", "Blok C").
_STREET_WORD = (
    r"(?!(?:No|Nomor|Nomer|Blok|Block|Ave|Avenue|St|Street|Rd|Road|Dr|Drive)\b)[A-Z][a-zA-Z'’-]+"
)
_ADDRESS = re.compile(
    r"(?:"
    # Jalan Melati No. 12, Jl. Sudirman 5, Gang Mawar III, Perumahan Griya Indah Blok C/7
    rf"\b(?:Jalan|Jln?\.?|Gang|Gg\.?|Perumahan|Perum\.?|Komplek|Kompleks|Komp\.?|Lorong)\s+"
    rf"(?:{_STREET_WORD}|\d+[A-Za-z]?)(?:\s+(?:{_STREET_WORD}|[IVX]+|\d+[A-Za-z]?))*"
    r"(?:,?\s*(?:No\.?|Nomor|Nomer|Blok|Block)\s*[A-Z0-9/-]+)*"
    # RT 03 / RW 05
    r"|\bRT\.?\s*\d{1,3}\s*/?\s*(?:RW\.?\s*\d{1,3})?"
    # Desa / Kelurahan / Kecamatan / Dusun / Banjar + name
    rf"|\b(?:Desa|Kelurahan|Kel\.|Kecamatan|Kec\.|Dusun|Banjar|Kampung)\s+{_CAP}(?:\s+{_CAP})?"
    # Singapore: Blk 123 Ang Mo Kio Ave 3, #05-12
    rf"|\b(?:Blk|Block)\s+\d+[A-Z]?(?:\s+{_STREET_WORD})*(?:\s+(?:Ave|Avenue|St|Street|Rd|Road|Dr|Drive)\.?(?:\s+\d+)?)?"
    r"|#\d{1,2}-\d{1,4}"
    # 12 Orchard Road / 5 Jalan ... handled above
    rf"|\b\d{{1,5}}\s+{_CAP}(?:\s+{_CAP})?\s+(?:Street|St\.|Road|Rd\.|Avenue|Ave\.|Lane|Drive|Crescent)\b"
    r")"
)
_SCHOOL = re.compile(
    r"(?:"
    # SD Negeri 3 Denpasar, SDN 1 Sukamaju, SMP Negeri 2, SMPN 5 Malang, MTsN 1, SMA Kristen Petra
    r"\b(?:SDIT|SDN|SDK|SD|SMPIT|SMPN|SMP|SMAN|SMA|SMKN|SMK|MTsN|MTs|MIN|MI|MAN|MA)\b"
    r"(?:\s+(?:Negeri|Swasta|Islam|Islam Terpadu|IT|Kristen|Katolik|Muhammadiyah|Plus|Global|"
    r"Internasional))?"
    rf"(?:\s+\d{{1,3}})?(?:\s+{_CAP}){{0,3}}"
    # Sekolah Dasar Harapan Bangsa, Sekolah Cendekia, Pondok Pesantren Al-Hikmah
    rf"|\b(?:Sekolah(?:\s+Dasar|\s+Menengah(?:\s+Pertama|\s+Atas)?)?|Pondok\s+Pesantren|"
    rf"Pesantren|Madrasah)(?:\s+(?:Negeri|Swasta))?(?:\s+\d{{1,3}})?(?:\s+{_CAP}){{1,4}}"
    # Rosyth School, Nanyang Primary School, Bina Bangsa Secondary School
    rf"|\b(?:{_CAP}\s+){{1,3}}(?:Institution|Academy|College|Akademi|Primary|Secondary|High|"
    r"International|Elementary|Junior)"
    r"(?:\s+School)?\b"
    rf"|\b(?:{_CAP}\s+){{1,3}}School\b"
    r")"
)
_SCHOOL_REQUIRES = re.compile(r"\d|Negeri|Swasta|Islam|Kristen|Katolik|[a-z]")
_SCHOOL_GENERIC_WORDS = frozenset(
    {"My", "Our", "The", "A", "New", "Old", "Primary", "Secondary", "High", "Junior", "This"}
)

# -- names -----------------------------------------------------------------------------

# Common Indonesian (and Singapore Malay/Chinese/Indian) given names. Lower case.
COMMON_GIVEN_NAMES = frozenset(
    """
    putu wayan gede made kadek nyoman komang ketut ni luh nengah iluh
    siti nur nurul muhammad muhamad mohammad mochammad moch ahmad achmad abdul abdullah
    agus andi andika anisa annisa arif arief aris asep bambang dedi dedy deni denny dian
    dimas dodi eko endang erik fajri farhan fatimah fitri galih gilang hadi hamid hana hendra
    heri hery ika ikhsan ilham imam irfan irma iwan joko kevin kurniawan lestari lukman maya
    mega nanda nia novi novita nugroho nurhaliza nuraini oktaviani puspita rahma rahmawati
    raka rani ratih reza rina rini riska rizal rizki rizky rudi sinta siska slamet sri
    sugeng sulastri susanti susi syifa taufik teguh tika tono tri tuti
    udin ujang umar usman vina wahyu wati wawan widya wulan yanti yoga yudi yuli yusuf zahra
    zaskia aisyah alif alya amalia aulia ayu azka bagas bima bunga cahya cinta citra danu
    desi dika dinda elsa fadil faisal fikri gita hafiz haikal hasan husein ibnu indra jihan
    kayla keisha laras lia lina lisa melati nabila nadia naufal nayla putra qori raditya
    rafi rafa raisa ratna salsa salsabila sekar tiara tiwi vino wening yasmin zidan
    sutrisno suparman supriyadi sumarni darmi paijo tukiyem ngatini parjo karto
    kartini wibowo setiawan santoso prasetyo hidayat saputra pratama ramadhan firmansyah
    hartono budiman gunawan halim tanoto lim tan wong chua goh ong teo ng lee
    wei ling jun ming hui xin jia yi kai siew mei hock
    nurul aishah farah syafiq haziq danish irfan aqil
    priya ravi arjun kumar lakshmi devi
    daniel michael david sarah rachel ethan ryan jason nicholas chloe emily jessica joshua
    samuel felicia angelina jonathan christopher gabriel natasha vanessa cindy stephanie
    """.split()
)

# Given names that are also common Indonesian or English words. Matched only after a cue,
# when the account name matches, when Presidio agrees, or mid-sentence with a capital letter.
AMBIGUOUS_GIVEN_NAMES = frozenset(
    """
    indah bunga budi putri bintang ayu sari dewi made mulia cahaya rahmat bayu embun mawar
    melati intan mutiara permata purnama fajar surya pelangi langit bulan bagus agung jaya
    kasih suci murni setia lintang senja angin wangi harum mentari tirta
    hope grace joy may june faith rose lily mark bill sunny ivy dawn summer will
    juni mei april agustus cinta putra citra salsa lestari laras tiara mega
    """.split()
)

# Capitalised words never taken as a name without a strong cue.
_NOT_NAMES = frozenset(
    """
    saya aku kami kita dia mereka ibu bapak ayah bunda mama papa nenek kakek adik kakak
    tuhan allah nabi indonesia singapura singapore malaysia jakarta bali denpasar surabaya
    bandung yogyakarta jogja medan makassar semarang malang solo bogor depok bekasi tangerang
    lombok jawa sumatra sumatera kalimantan sulawesi papua asean nusantara kota desa
    senin selasa rabu kamis jumat sabtu minggu januari februari maret april mei juni juli
    agustus september oktober november desember monday tuesday wednesday thursday friday
    saturday sunday january february march july august october december
    i my we our you he she they the a an and but or so then when after before this that
    one day today yesterday tomorrow every last next first finally suddenly however
    hari pada suatu ketika pagi siang sore malam setelah sebelum lalu kemudian akhirnya
    tetapi tapi dan atau karena jika kalau ketika saat waktu sekolah rumah kelas guru
    lebaran idul fitri natal nyepi galungan imlek ramadan ramadhan merdeka
    english bahasa inggris matematika ipa ips sd smp sma rt rw no jalan
    dear hello hi yours sincerely regards terima kasih salam assalamualaikum
    nextscholar google youtube instagram tiktok whatsapp
    me him her his hers them us it its your yours mine ours
    bu pak mbak mba mas kak dik dek om tante bude pakde paman bibi eyang mbah ustaz ustadz
    ustazah ustadzah bli mbok uncle aunty auntie aunt mr mrs ms miss mdm madam teacher cikgu
    coach grandma grandpa cik encik puan haji hajjah kabupaten kecamatan kelurahan
    kartini soekarno sukarno hatta diponegoro dewantara sudirman pattimura cut nyak dien
    imam bonjol suharto soeharto habibie jokowi prabowo gajah mada hayam wuruk
    """.split()
)

# Cues after which the next word is a name even in lower case ("nama saya putu").
_STRONG_CUES = re.compile(
    r"(?i)\b(?:nama\s+(?:lengkap\s+|panggilan\s+)?(?:saya|aku|ku|kami)(?:\s+adalah)?|namaku(?:\s+adalah)?|"
    r"namanya(?:\s+adalah)?|bernama|dipanggil|biasa\s+dipanggil|panggil\s+(?:saya|aku)|"
    r"memanggil(?:ku|\s+(?:saya|aku|ku))|"
    r"panggilanku|panggilan\s+(?:saya|aku)|julukan(?:ku|nya)?|"
    r"my\s+(?:full\s+|nick)?name\s+is|(?:his|her|their)\s+name\s+(?:is|was)|"
    r"call\s+me|called|named|nicknamed|known\s+as)\s*[:,]?\s+"
)
# Cues after which a capitalised word is a name ("teman saya Komang", "Bu Sari", "my friend Budi").
_TITLE_CUES = re.compile(
    r"(?:\b(?:Bu|Pak|Ibu|Bapak|Mbak|Mba|Mas|Kak|Dik|Dek|Om|Tante|Bude|Pakde|Paman|Bibi|Nenek|"
    r"Kakek|Eyang|Mbah|Ustaz|Ustadz|Ustazah|Ustadzah|Bli|Mbok|Uncle|Aunty|Auntie|Aunt|Mr|Mrs|"
    r"Ms|Miss|Mdm|Madam|Teacher|Cikgu|Coach|Grandma|Grandpa|Cik|Encik|Puan|Haji|Hajjah)\.?"
    r"|(?i:\b(?:adik|adikku|kakak|kakakku|abang|abangku|teman|temanku|kawan|kawanku|sahabat|"
    r"sahabatku|sepupu|sepupuku|tetangga|tetanggaku|pacar)(?:\s+(?:saya|aku|baik|dekat|"
    r"sekelas|perempuan|laki-laki|kecil|tersayang))*"
    r"|\bmy\s+(?:best\s+|good\s+|close\s+|little\s+|younger\s+|older\s+|elder\s+|big\s+)?"
    r"(?:friend|friends|brother|sister|cousin|classmate|neighbour|neighbor|buddy|mother|father|"
    r"mum|mom|dad)(?:\s*,)?"
    r"|\b(?:with|dengan|bersama|sama|and|dan)))\s+"
)
_WORD = re.compile(r"[A-Za-z][A-Za-z'’-]*")
_BARE_WORD = re.compile(r"[A-Za-z][A-Za-z-]*(?:['’](?![sS]\b)[A-Za-z]+)?")
_PERSON_NEXT = re.compile(
    r"(?i)(?:['’]s\b|\s*,|\s+(?:dan|and|dengan|bersama|juga|selalu|sudah|tidak|pun|adalah|"
    r"berkata|bilang|bertanya|menjawab|mengajak|tersenyum|menangis|tertawa|pergi|datang|"
    r"called|said|told|asked|held|took|smiled|laughed|cried|went|came|is|was|has|had|"
    r"always|never|also|and)\b)"
)
_ENGLISH_SOFT_CUE = re.compile(r"(?i)\b(?:call\s+me|called|named|nicknamed|known\s+as)\s*[:,]?\s+$")


@dataclass(frozen=True, slots=True)
class Finding:
    start: int
    end: int
    kind: str


@dataclass(slots=True)
class Redaction:
    """The redacted text plus the tag -> original map needed to restore feedback."""

    text: str
    originals: dict[str, str] = field(default_factory=dict)
    counts: dict[str, int] = field(default_factory=dict)

    @property
    def changed(self) -> bool:
        return bool(self.originals)

    def restore(self, value: str) -> str:
        if not self.originals:
            return value

        def swap(match: re.Match[str]) -> str:
            tag = f"[{match.group(1)}_{int(match.group(2))}]"
            return self.originals.get(tag, match.group(0))

        return TAG_PATTERN.sub(swap, value)


PresidioClient = Callable[[str], list[Finding]]


def _sentence_start(text: str, index: int) -> bool:
    cursor = index - 1
    while cursor >= 0 and text[cursor] in " \t\"'“‘(":
        cursor -= 1
    return cursor < 0 or text[cursor] in ".!?\n:"


def _capitalised(word: str) -> bool:
    return word[:1].isupper()


def _extend_name(text: str, start: int, end: int) -> int:
    """Grow a name over following capitalised words: "Siti" -> "Siti Nurhaliza"."""

    for _ in range(3):
        match = re.match(
            r"(?: (?:bin|binti|binte|bte|van|de|al|el|s/o|d/o|a/l|a/p))? ([A-Z][a-zA-Z'’-]+)",
            text[end:],
        )
        if not match or match.group(1).lower() in _NOT_NAMES:
            break
        end += match.end()
    return end


def _bare_word(text: str, index: int) -> re.Match[str] | None:
    """The word at ``index`` without a possessive ("Theodora's" -> "Theodora")."""

    return _BARE_WORD.match(text, index)


def _known_name_tokens(known_names: Iterable[str]) -> set[str]:
    tokens: set[str] = set()
    for name in known_names:
        for token in _WORD.findall(name or ""):
            if len(token) >= 2 and token.lower() not in _NOT_NAMES:
                tokens.add(token.lower())
    return tokens


def _name_findings(text: str, known: set[str], *, strict: bool = False) -> list[Finding]:
    confirmed: set[str] = set(known)
    found: list[Finding] = []

    # 0. Strict mode: any capitalised word in mid-sentence is treated as a name or place.
    # Catches names with no cue ("Kemarin Rangga dan saya") at the cost of hiding places.
    if strict:
        for word in _BARE_WORD.finditer(text):
            token = word.group(0)
            lower = token.lower()
            if (
                len(token) >= 3
                and _capitalised(token)
                and not token.isupper()
                and lower not in _NOT_NAMES
                and lower.rstrip("s") not in _NOT_NAMES
                and not _sentence_start(text, word.start())
            ):
                confirmed.add(lower)

    # 1. Cues decide a name even when it is an ordinary word.
    for match in _STRONG_CUES.finditer(text):
        word = _bare_word(text, match.end())
        if not word or word.group(0).lower() in _NOT_NAMES:
            continue
        # English "called", "named" and "known as" also describe things: need a capital.
        if _ENGLISH_SOFT_CUE.search(match.group(0)) and not _capitalised(word.group(0)):
            continue
        end = _extend_name(text, word.start(), word.end())
        found.append(Finding(word.start(), end, NAME))
        confirmed.update(w.lower() for w in _WORD.findall(text[word.start() : end]))
    for match in _TITLE_CUES.finditer(text):
        word = _bare_word(text, match.end())
        if not word or not _capitalised(word.group(0)):
            continue
        lower = word.group(0).lower()
        cue = match.group(0).strip().lower()
        weak_joiner = cue in {"with", "dengan", "bersama", "sama", "and", "dan"}
        if lower in _NOT_NAMES:
            continue
        if weak_joiner and lower not in COMMON_GIVEN_NAMES | AMBIGUOUS_GIVEN_NAMES | confirmed:
            continue
        end = _extend_name(text, word.start(), word.end())
        found.append(Finding(word.start(), end, NAME))
        confirmed.update(w.lower() for w in _WORD.findall(text[word.start() : end]))

    # 2. Name list, account names and names already confirmed elsewhere in the essay.
    for word in _WORD.finditer(text):
        token = re.sub(r"['’](?:s)?$", "", word.group(0))  # "Putu's" -> "Putu"
        lower = token.lower()
        if not token or lower in _NOT_NAMES:
            continue
        capital = _capitalised(token)
        starts_sentence = _sentence_start(text, word.start())
        if lower in known:
            # The child's own account name: capitalised anywhere, or in lower case if it is
            # not also an ordinary word ("ayu" stays when it means pretty).
            take = capital or lower not in AMBIGUOUS_GIVEN_NAMES
        elif lower in confirmed:
            # A name found by a cue elsewhere. An ordinary word at the start of a sentence
            # ("Bunga mawar itu...") stays, because there it is usually the word.
            # It is still hidden when a person-like word follows ("Indah dan saya").
            take = capital and not (
                starts_sentence
                and lower in AMBIGUOUS_GIVEN_NAMES
                and not _PERSON_NEXT.match(text, word.start() + len(token))
            )
        elif lower in AMBIGUOUS_GIVEN_NAMES:
            # Ordinary words too: only mid-sentence with a capital, never months or "Made".
            take = capital and not starts_sentence and lower not in _NEVER_ALONE
        else:
            take = capital and lower in COMMON_GIVEN_NAMES
        if take:
            end = _extend_name(text, word.start(), word.start() + len(token))
            found.append(Finding(word.start(), end, NAME))
    return found


# Ambiguous words never taken from the list alone, even mid-sentence.
_NEVER_ALONE = frozenset({"made", "may", "will", "mark", "juni", "mei", "april", "agustus", "bill"})


def find_personal_details(
    text: str, *, known_names: Iterable[str] = (), strict: bool = False
) -> list[Finding]:
    """Layer 1 findings: patterns, name list and cues. Overlaps are not yet resolved."""

    findings: list[Finding] = []
    for pattern, kind in (
        (_EMAIL, EMAIL),
        (_PHONE, PHONE),
        (_SG_NRIC, ID_NUMBER),
        (_ID_NUMBER, ID_NUMBER),
        (_HANDLE, HANDLE),
        (_ADDRESS, ADDRESS),
    ):
        findings.extend(Finding(m.start(), m.end(), kind) for m in pattern.finditer(text))
    for match in _SCHOOL.finditer(text):
        value = match.group(0).strip()
        words = value.split()
        if len(words) < 2 or all(w in _SCHOOL_GENERIC_WORDS for w in words[:-1]):
            continue
        if not _SCHOOL_REQUIRES.search(value):
            continue
        findings.append(Finding(match.start(), match.start() + len(value), SCHOOL))
    findings.extend(_name_findings(text, _known_name_tokens(known_names), strict=strict))
    return findings


def _resolve(findings: list[Finding]) -> list[Finding]:
    ordered = sorted(findings, key=lambda f: (-(f.end - f.start), -_PRIORITY[f.kind], f.start))
    kept: list[Finding] = []
    for finding in ordered:
        if finding.end <= finding.start:
            continue
        if any(finding.start < k.end and k.start < finding.end for k in kept):
            continue
        kept.append(finding)
    return sorted(kept, key=lambda f: f.start)


def redact_essay(
    text: str,
    *,
    known_names: Iterable[str] = (),
    presidio: PresidioClient | None = None,
    strict: bool = False,
) -> Redaction:
    """Swap personal details for numbered tags. Same original text -> same tag.

    ``strict`` also hides every capitalised word in mid-sentence (names and places).
    """

    findings = find_personal_details(text, known_names=known_names, strict=strict)
    if presidio is not None:
        try:
            findings.extend(presidio(text))
        except Exception:  # noqa: BLE001 - layer 1 still protects the essay
            pass
    kept = _resolve(findings)
    pieces: list[str] = []
    originals: dict[str, str] = {}
    by_value: dict[tuple[str, str], str] = {}
    counters: dict[str, int] = {}
    counts: dict[str, int] = {}
    cursor = 0
    for finding in kept:
        original = text[finding.start : finding.end]
        key = (finding.kind, original.casefold())
        tag = by_value.get(key)
        if tag is None:
            counters[finding.kind] = counters.get(finding.kind, 0) + 1
            tag = f"[{finding.kind}_{counters[finding.kind]}]"
            by_value[key] = tag
            originals[tag] = original
        counts[finding.kind] = counts.get(finding.kind, 0) + 1
        pieces.append(text[cursor : finding.start])
        pieces.append(tag)
        cursor = finding.end
    pieces.append(text[cursor:])
    return Redaction("".join(pieces), originals, counts)


# -- feedback restoration --------------------------------------------------------------

_FREE_TEXT_FIELDS = ("overall_summary", "revision_task", "transfer_goal")
_LIST_FIELDS = ("strengths", "priorities")
_QUOTE_LIMIT = 320


def restore_feedback(output: dict[str, Any], redaction: Redaction) -> dict[str, Any]:
    """Put the original details back into quotes and feedback text, in place."""

    if not redaction.changed or not isinstance(output, dict):
        return output
    for key in _FREE_TEXT_FIELDS:
        if isinstance(output.get(key), str):
            output[key] = redaction.restore(output[key])
    for key in _LIST_FIELDS:
        if isinstance(output.get(key), list):
            output[key] = [redaction.restore(v) if isinstance(v, str) else v for v in output[key]]
    for criterion in output.get("criterion_feedback") or []:
        if not isinstance(criterion, dict):
            continue
        for key in ("what_works", "next_step"):
            if isinstance(criterion.get(key), str):
                criterion[key] = redaction.restore(criterion[key])
        for span in criterion.get("evidence_spans") or []:
            if isinstance(span, dict) and isinstance(span.get("quote"), str):
                quote = redaction.restore(span["quote"])
                # A restored name can make a quote longer than the limit; a shorter prefix is
                # still a verbatim quote and the offsets are recomputed afterwards.
                span["quote"] = quote[:_QUOTE_LIMIT]
    return output


REDACTION_NOTE = (
    "Privacy note: personal details in the essay were replaced with tags such as [NAME_1], "
    "[SCHOOL_1] or [PHONE_1] before you received it. Treat each tag as the ordinary word it "
    "stands for (a tag for a name is a person's name), do not mark tags as errors, copy tags "
    "exactly when quoting, and never guess what a tag hides."
)


# -- optional Presidio service ---------------------------------------------------------

_PRESIDIO_KINDS = {"PERSON": NAME, "PHONE_NUMBER": PHONE, "EMAIL_ADDRESS": EMAIL}


def presidio_client(
    url: str, *, language: str = "en", timeout: float = 5.0, min_score: float = 0.6
) -> PresidioClient:
    """Client for a self-hosted Presidio analyzer (``POST /analyze``)."""

    endpoint = url.rstrip("/") + "/analyze"

    def analyse(text: str) -> list[Finding]:
        body = json.dumps(
            {"text": text, "language": language, "entities": sorted(_PRESIDIO_KINDS)}
        ).encode()
        request = Request(
            endpoint, data=body, headers={"Content-Type": "application/json"}, method="POST"
        )
        with urlopen(request, timeout=timeout) as response:  # noqa: S310 - operator-set URL
            results = json.loads(response.read())
        findings = []
        for item in results if isinstance(results, list) else []:
            kind = _PRESIDIO_KINDS.get(item.get("entity_type"))
            start, end = item.get("start"), item.get("end")
            if (
                kind
                and type(start) is int
                and type(end) is int
                and 0 <= start < end <= len(text)
                and float(item.get("score", 0)) >= min_score
            ):
                word = text[start:end]
                if kind == NAME and (word.lower() in _NOT_NAMES or not _capitalised(word)):
                    continue
                findings.append(Finding(start, end, kind))
        return findings

    return analyse
