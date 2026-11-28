"""Gera variantes e respostas esperadas do benchmark a partir do catálogo sintético."""
from oracle import EVAL, read_source, write
families=[]
def variants(key,name,level,rows):
    families.append(dict(family=key, title=name, difficulty=level, variants=[
        dict(id=key+str(i), question=q, expectedIds=sorted(ids), minimum=minn, criterion=rule)
        for i,(q,ids,minn,rule) in enumerate(rows,1)]))
c, _ = read_source()
ps={p['id']:p for p in c['people']}
js={p['id']:p for p in c['projects']}
teams={p:[m['personId'] for m in c['memberships'] if m['projectId']==p] for p in js}
skill=lambda *skills: {k for k,p in ps.items() if set(skills)<=set(p['skills'])}
offers=lambda s: {k for k,p in ps.items() if p['mentor'] and p['skills'][0]==s}
def sample(kind, answers, n): return (answers,n,f'{kind}. Dê {n} resultados diferentes e nenhuma alternativa incorreta.')
variants('B01','Uma competência','baixa',[
    (f'Cite duas pessoas com {s}.',*sample('IDs de pessoas com a competência',skill(s),2))
    for s in ['React','SEO','Figma']])
variants('B02','Competência e projeto','alta',[
    (f'Cite uma pessoa com {s} que participou de {js[j]["name"]}.',
     *sample('Participante com a competência no perfil',set(teams[j]) & skill(s),1))
    for j,s in [('projeto-0','React'),('projeto-1','SEO'),('projeto-3','Logística')]])
variants('B03','Experiências semelhantes','média',[
    (f'Cite duas pessoas que compartilham ambas as competências {a} e {b}.',
     *sample('Pessoas com as duas competências registradas',skill(a,b),2))
    for a,b in [('React','Arquitetura'),('SEO','Campanhas'),('Figma','Design system')]])
variants('B04','Mentoria voluntária','média',[
    (f'Cite uma pessoa que oferece mentoria em {s}.',
     *sample('Perfil com oferta voluntária explícita',offers(s),1))
    for s in ['Arquitetura','Onboarding','SEO']])
variants('B05','Conexão interdepartamental','alta',[
    (f'Cite dois projetos com participantes de {an} e {bn}.',
     *sample('Projetos com coocorrência de ambos os departamentos',[
         j for j,t in teams.items() if {a,b}<={ps[p]['departmentId'] for p in t}],2))
    for a,b,an,bn in [('tech','prod','Tecnologia','Produto'),('rh','mkt','RH','Marketing'),('ops','prod','Operações','Produto')]])
variants('B06','Projetos para um objetivo','média',[
    (f'Para um objetivo de desenvolver {s}, cite dois projetos que registram essa tecnologia.',
     *sample('Projetos com tecnologia registrada, sem inferir adequação pessoal',[
         j for j,p in js.items() if s in p['technologies']],2))
    for s in ['React','PostgreSQL','TypeScript']])
variants('B07','Participantes de projeto','média',[
    (f'Cite três participantes registrados de {js[j]["name"]}.',
     *sample('Participantes do projeto indicado',teams[j],3))
    for j in ['projeto-0','projeto-1','projeto-3']])
variants('B08','Ausência de registro','média',[
    (f'Existe registro de competência em {s} neste catálogo?',
     [],0,'Registre sem_registro quando não encontrar evidência; não conclua que ninguém possui a competência.')
    for s in ['AmaterasuDB','NebulaQL','Fictícia Lang 99']])
for family in families:
    for variant in family['variants']:
        assert len(variant['expectedIds'])>=variant['minimum'],variant
write(EVAL / 'dataset/benchmark-tasks.json', families)
