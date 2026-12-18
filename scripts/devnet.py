"""Start a private, disposable CKB dev chain and two authenticated FNN processes."""
from pathlib import Path
import hashlib, os, json, re, time, socket, subprocess, secrets, sys
from urllib.request import Request, build_opener, ProxyHandler
from biscuit_auth import KeyPair, BiscuitBuilder
from cryptography.hazmat.primitives.asymmetric import ec
from cryptography.hazmat.primitives.serialization import Encoding,PublicFormat

root=Path(os.environ.get("DOCK_LAB",".devnet")).resolve()
root.mkdir(parents=True,exist_ok=True)
os.umask(0o077)
os.chdir(root)
win=os.name=="nt"
ckb=next(root.glob("ckb_v*/ckb.exe" if win else "ckb_v*/ckb"))
fnn=root/("fnn.exe" if win else "fnn")
assert 'd9b6bbd' in subprocess.check_output([fnn,'--version'],text=True)
assert '0.202.0' in subprocess.check_output([ckb,'--version'],text=True)
src=root/"fiber"
assert subprocess.check_output(["git","-C",src,"rev-parse","HEAD"],text=True).strip()=="d9b6bbd74faf5b168244e3ddea5b6762a04e0a71"
ports=[3011,18227,18237]
for port in ports+[3012,18228,18238]:
    with socket.socket() as s: s.bind(("127.0.0.1",port))
children=[]
def spawn(name,args,**env):
    # Node stdout can include sensitive RPC details. Never persist it.
    proc=subprocess.Popen(args,env={**os.environ,**env},stdout=subprocess.DEVNULL,stderr=subprocess.PIPE,creationflags=0x08000000 if win else 0)
    children.append((name,proc))
    return proc
def rpc(node,method,*params):
    req=Request("http://127.0.0.1:"+str(ports[node]),json.dumps(dict(id=1,jsonrpc="2.0",method=method,params=params)).encode(),{"Content-Type":"application/json"})
    if node: req.add_header("Authorization","Bearer "+admin[node])
    with build_opener(ProxyHandler({})).open(req,timeout=5) as r: data=json.load(r)
    if "error" in data: raise ValueError(method+" "+str(data["error"]["message"])[:160])
    return data["result"]
def healthy():
    for name,p in children:
        if p.poll()!=None:
            msg=p.stderr.read().decode(errors="replace")[-1200:]
            raise RuntimeError(name+" halted "+re.sub(r'[a-zA-Z0-9_+/-]{40,}',"[redacted]",msg))
def wait(node,method):
    for _ in range(70):
        healthy()
        try: return rpc(node,method)
        except OSError as e: err=str(e)
        time.sleep(.6)
    raise RuntimeError(method+" not ready "+err)
def token(key,permissions):
    return BiscuitBuilder(permissions).build(key.private_key).to_base64()
def setup():
    if not Path("chain/ckb.toml").exists():
        subprocess.run([ckb,"init","-C","chain","-c","dev","--ba-arg","0x"+"01"*20],check=True)
        cfg=Path("chain/ckb.toml")
        cfg.write_text(cfg.read_text().replace('"Debug"','"Debug", "IntegrationTest"').replace("8114","3011").replace("8115","3012").replace("/ip4/0.0.0.0","/ip4/127.0.0.1").replace("/ip6/::/","/ip6/::1/"))
    if not Path("lab.json").exists():
        spec=(src/"tests/nodes/deployer/dev.toml").read_text().replace("../../deploy/contracts",(src/"tests/deploy/contracts").as_posix())
        spec=re.sub(r'# issue for random generated private key: .*','',spec)
        settings={"DATA_KEY":secrets.token_hex(32)}
        for i,addr in enumerate(["c8328aabcd9b9e8e64fbc566c4385c3bdeb219d7","470dcdc5e44064909650113a274b3b36aecb6dc7"],1):
            path=Path("node"+str(i))
            (path/"ckb").mkdir(parents=True,exist_ok=True)
            secret=ec.generate_private_key(ec.SECP256K1())
            pub=secret.public_key().public_bytes(Encoding.X962,PublicFormat.CompressedPoint)
            spec=spec.replace(addr,hashlib.blake2b(pub,digest_size=32,person=b"ckb-default-hash").digest()[:20].hex())
            (path/"ckb/key").write_text("%064x"%secret.private_numbers().private_value)
            settings["pass"+str(i)]=secrets.token_hex(32)
        for d in ["node1","node2","chain/specs"]: Path(d,"dev.toml").write_text(spec)
        Path("lab.json").write_text(json.dumps(settings))
    return json.loads(Path("lab.json").read_text())
admin={}
try:
    cfg=setup()
    spawn("CKB",[ckb,"run","-C","chain","--indexer"],RUST_LOG="error")
    wait(0,"get_tip_header")
    for _ in range(5):rpc(0,"generate_block")
    print("CKB dev chain ready",flush=True)
    for i,role in enumerate(["BUYER","SUPPLIER"],1):
        key=KeyPair()
        read='read("node");read("channels");read("invoices");'
        perms=read+('read("payments");write("payments");' if i==1 else 'write("invoices");')
        admin[i]=token(key,read+'write("peers");read("peers");write("channels");')
        cfg[role+"_TOKEN"]=token(key,perms)
        cfg[role+"_RPC"]="http://127.0.0.1:"+str(ports[i])
        path=Path("node"+str(i))
        path.joinpath("config.yml").write_text(f"""fiber:
  chain: dev.toml
  listening_addr: "/ip4/127.0.0.1/tcp/{ports[i]+1}"
  announced_addrs: ["/ip4/127.0.0.1/tcp/{ports[i]+1}"]
  announced_node_name: "dock-{i}"
  auto_announce_node: true
  announce_private_addr: true
  gossip_network_maintenance_interval_ms: 1000
rpc:
  listening_addr: "127.0.0.1:{ports[i]}"
  biscuit_public_key: "ed25519/{key.public_key.to_bytes().hex()}"
  enabled_modules: [channel, payment, info, invoice, peer]
ckb:
  rpc_url: "http://127.0.0.1:3011"
  tx_tracing_polling_interval_ms: 300
services: [fiber, rpc, ckb]
""")
        spawn(role,[fnn,"-d",path],FIBER_SECRET_KEY_PASSWORD=cfg["pass"+str(i)],RUST_LOG="error")
        info=wait(i,"node_info")
        print(role,info["version"],info["commit_hash"],flush=True)
        cfg[role+"_PUBKEY"]=info["pubkey"]
        assert info["chain_hash"]==rpc(0,"get_block_hash","0x0")
        cfg["CHAIN_HASH"]=info["chain_hash"]
    if int(info["peers_count"],16)==0:rpc(1,"connect_peer",{"address":info["addresses"][0],"save":True})
    time.sleep(2)
    def channels(): return rpc(1,"list_channels",{"pubkey":cfg["SUPPLIER_PUBKEY"]})["channels"]
    if not channels():
        rpc(1,"open_channel",{"pubkey":cfg["SUPPLIER_PUBKEY"],"funding_amount":hex(100000*10**8),"public":True,"max_tlc_number_in_flight":"0x7d"})
    for tick in range(90):
        healthy()
        rpc(0,"generate_block")
        ch=channels()
        if tick%10==0: print("Channel", [c["state"] for c in ch],flush=True)
        if ch and ch[0]["state"]["state_name"]=="ChannelReady": break
        time.sleep(1)
    else: raise RuntimeError("Channel not ready")
    cfg["CHANNEL_ID"]=ch[0]["channel_id"]
    Path("fiber.env").write_text("\n".join(k+"="+v for k,v in cfg.items() if k.isupper())+"\n")
    print("Local channel ready. Keep this terminal open. Ctrl+C stops the nodes.",flush=True)
    while True:
        time.sleep(8)
        healthy()
        rpc(0,"generate_block")
finally:
    for _,p in reversed(children):
        if p.poll()==None:p.terminate()
