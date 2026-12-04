import re,html
TOK=re.compile(r'(<!--[\s\S]*?-->|<script[\s\S]*?</script>|<style[\s\S]*?</style>|<svg[\s\S]*?</svg>|<[^>]+>)')
ATTR=re.compile(r'(\s(?:alt|aria-label|title|placeholder|content)=")([^"]*)(")')
META_OK=re.compile(r'(name|property)="(description|og:title|og:description|og:image:alt)"')
def norm(s):return re.sub(r'\s+',' ',html.unescape(s)).strip()
def walk(src,fn_text,fn_attr):
    out=[]
    for part in TOK.split(src):
        if not part:continue
        if part.startswith('<'):
            if part.startswith(('<script','<style','<svg','<!--')) or part.startswith('</'):out.append(part);continue
            ismeta=part.startswith('<meta')
            if ismeta and not META_OK.search(part):out.append(part);continue
            def r(m):
                if ismeta and not m.group(1).strip().startswith('content'):return m.group(0)
                if not ismeta and m.group(1).strip().startswith('content'):return m.group(0)
                v=norm(m.group(2))
                if not v:return m.group(0)
                return m.group(1)+fn_attr(v,m.group(2))+m.group(3)
            out.append(ATTR.sub(r,part))
        else:
            v=norm(part)
            if not v:out.append(part);continue
            lead=re.match(r'\s*',part).group(0);trail=re.search(r'\s*$',part).group(0)
            out.append(lead+fn_text(v,part)+trail)
    return ''.join(out)
