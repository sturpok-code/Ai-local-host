"""Disposable offline Samba AD database. No listener or production directory."""
import os, json, subprocess, secrets, tempfile, ldb
from samba.auth import system_session
from samba.param import LoadParm
from samba.samdb import SamDB
from samba.dcerpc.security import dom_sid
from samba.ndr import ndr_unpack
assert os.environ.get("RUNNER_ENVIRONMENT")=="github-hosted"
profiles=json.load(open("profiles.json"))["people"]
with tempfile.TemporaryDirectory() as root:
    subprocess.run(["samba-tool","domain","provision","--realm=MI.EXAMPLE.INVALID","--domain=MILAB",
        "--server-role=dc","--dns-backend=SAMBA_INTERNAL","--targetdir="+root,"--host-name=milabdc",
        "--host-ip=127.0.0.2","--use-rfc2307","--adminpass=F9!a"+secrets.token_hex(20)],check=True,stdout=subprocess.DEVNULL)
    lp=LoadParm()
    lp.load(root+"/etc/smb.conf")
    db=SamDB(url=root+"/private/sam.ldb",session_info=system_session(),lp=lp)
    def lookup(name):
        return db.search(base=db.domain_dn(),expression="(sAMAccountName="+name+")",attrs=["objectSid"])[0]
    bysid={}
    for role in sorted({g for p in profiles for g in p["groups"]}):
        db.newgroup("Lab"+role)
        bysid[bytes(lookup("Lab"+role)["objectSid"][0])]=role
    def roles(name):
        token=db.search(base=lookup(name).dn,scope=ldb.SCOPE_BASE,attrs=["tokenGroups"])[0]
        return sorted(bysid[bytes(s)] for s in token["tokenGroups"] if bytes(s) in bysid)
    output={}
    for p in profiles:
        name=p["name"]
        db.newuser(name,"Fx9!"+secrets.token_hex(20))
        for g in p["groups"]: db.add_remove_group_members("Lab"+g,[name],add_members_operation=True)
        output[name]=roles(name)
        assert output[name]==sorted(p["groups"]),name
    db.add_remove_group_members("LabAdmin",["miAdmin"],add_members_operation=False)
    assert roles("miAdmin")==[]
    print("PASS Samba AD tokenGroups",len(output),"users",len(bysid),"groups and admin removal")
    json.dump(output,open("tokens.json","w"))
