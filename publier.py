#!/usr/bin/env python3
"""Publie le panneau installe sur ce Mac : python3 publier.py VERSION "note"   (VERSION = AAAA.M.J.N)"""
import sys,re,json,hashlib,os,subprocess
P=os.path.expanduser('~/Library/Application Support/Adobe/CEP/extensions/ClaudePanel/'); D=os.path.dirname(os.path.abspath(__file__))+'/'
v,note=sys.argv[1],sys.argv[2]; F=['host.jsx','index.html','transitions.js','apercu.js','calque-modele.xml']; H={}
s=open(P+'index.html',encoding='utf-8',newline='').read(); s,n=re.subn(r'const VERSION = "[\d.]+"','const VERSION = "%s"'%v,s); assert n==1
open(P+'index.html','w',encoding='utf-8',newline='').write(s)
for f in F:
    b=open(P+f,'rb').read(); assert not re.search(rb'sk-ant-[A-Za-z0-9]|/Users/|@gmail',b),f; open(D+f,'wb').write(b); H[f]=hashlib.sha256(b).hexdigest()
json.dump({'version':v,'note':note,'fichiers':H},open(D+'version.json','w',encoding='utf-8'),ensure_ascii=False,indent=1)
