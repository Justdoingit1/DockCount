"""Install the pinned binaries under DOCK_LAB. Windows x64 or Ubuntu x64."""
from pathlib import Path
import subprocess, os, hashlib, sys, platform
win=os.name=="nt"
if platform.machine().lower() not in ('amd64','x86_64'):sys.exit('This bootstrap requires x86-64.')
lab=Path(os.getenv("DOCK_LAB",".devnet")).resolve()
lab.mkdir(exist_ok=True,parents=True)
os.umask(0o077)
def install(repo,tag,name,digest):
    archive=lab/name
    if not archive.exists():
        subprocess.run(["curl","-fLsS","--retry","3","https://github.com/nervosnetwork/"+repo+"/releases/download/"+tag+"/"+name,"-o",archive],check=True)
    if hashlib.sha256(archive.read_bytes()).hexdigest()!=digest:
        raise RuntimeError("Checksum mismatch on "+name)
    subprocess.run(["tar","-xf",name],cwd=lab,check=True)
if win:
    install("ckb","v0.202.0","ckb_v0.202.0_x86_64-pc-windows-msvc.zip","8a8db5c9855d067c8740b7058f3dc66bfaa55373fae126013b0a02ac5c05013b")
    install("fiber","v0.10.1","fnn_v0.10.1-x86_64-windows.tar.gz","d4830db4d73e398d20531a512590f1231c694e4d9d42e3fe882bfd0acb5241ac")
else:
    install("ckb","v0.202.0","ckb_v0.202.0_x86_64-unknown-linux-gnu-portable.tar.gz","022b13461d081f872ec2665510861d88ecc3f5c11d0aae5a75d646251add23ec")
    install("fiber","v0.10.1","fnn_v0.10.1-x86_64-linux-portable.tar.gz","a60206ba5f7056ba939cb889c9468f9892f9279c4e735ff3cdd555a692586bd7")
if not (lab/"fiber").exists():
    subprocess.run(["git","clone","--depth","1","--branch","v0.10.1","https://github.com/nervosnetwork/fiber.git","fiber"],cwd=lab,check=True)
if not (lab/"access.env").exists():subprocess.run(["node","scripts/access.mjs"],check=True)
print("Lab installed. Run scripts/devnet.py in this environment.")
