"""Build ballot.html: inlines data/*.json into template.html."""
import json, pathlib
R = pathlib.Path(__file__).parent

# Required if published publicly during the election period: name and street address (no PO box).
# Cloudflare Worker URL for the corrections form (see worker/). Empty = show the GitHub link instead.
CORRECTIONS_ENDPOINT = "https://coffs-corrections.talke.workers.dev"
# Set True only once the email-requiring Worker in worker/src/index.js is deployed.
CORRECTIONS_NEED_EMAIL = False

AUTHORISATION = "Authorised by Christopher Talke Buscaino, 5 Broadwater Street, Sandy Beach NSW 2450."  # e.g. "Authorised by Jane Citizen, 1 Example St, Coffs Harbour NSW 2450."
order = ["rose", "johnston", "fox", "towells", "obrien"]
data = {
    "cands": [json.load(open(R / f"data/candidates/{s}.json")) for s in order],
    "context": json.load(open(R / "data/context.json")),
    "blind": json.load(open(R / "data/blind.json")),
}
for c in data["cands"]:
    c.pop("flagged", None); c.pop("excluded", None)
_bl=json.loads((R/"data"/"blind.json").read_text(encoding="utf-8"))
_bad=[c["text"] for c in _bl["cards"] if any(w in c["text"].lower() for w in ("summary of a post","exact wording not"))]
assert not _bad, f"quiz must not use summaries of posts: {_bad}"
blob = json.dumps(data, ensure_ascii=False).replace("</", "<\\/")
css = (R / "campfire/campfire.css").read_text(encoding="utf-8")
html = (R / "template.html").read_text(encoding="utf-8").replace("/*CAMPFIRE*/", css).replace("/*DATA*/null", blob).replace('/*ENDPOINT*/""', json.dumps(CORRECTIONS_ENDPOINT)).replace("/*NEED_EMAIL*/false", "true" if CORRECTIONS_NEED_EMAIL else "false").replace("<!--AUTH-->", (f'<p class="foot">{AUTHORISATION.replace("Christopher Talke Buscaino", '<button type="button" class="who" aria-haspopup="dialog">Christopher Talke Buscaino</button>')}</p>' if AUTHORISATION else ""))
out = R.parent / "dist" / "index.html"
out.parent.mkdir(exist_ok=True)
out.write_text(html, encoding="utf-8")
print("wrote", out, len(html))
