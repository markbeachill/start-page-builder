using System.Net.Sockets;
using System;
using System.IO;
using System.IO.Compression;
using System.Linq;
using System.Text;
using System.Net;
using System.Diagnostics;
using System.Collections.Generic;
using System.Web.Script.Serialization;
using System.Security.Cryptography;
using System.Windows.Forms;
using System.Reflection;
using System.Threading;
using Map = System.Collections.Generic.Dictionary<string,object>;

partial class StartPage {
    static readonly JavaScriptSerializer Json = new JavaScriptSerializer { MaxJsonLength=8000000 };
    static readonly UTF8Encoding Utf8 = new UTF8Encoding(false);
    static readonly Dictionary<string,byte[]> Site = new Dictionary<string,byte[]>();
    static readonly string Key = Guid.NewGuid().ToString("N")+Guid.NewGuid().ToString("N");
    static string Root, Origin;
    static bool Testing;
    static string PathOf(string relative){return Path.Combine(Root,relative);}
    static string Get(Map m,string k){return m.ContainsKey(k)?Convert.ToString(m[k]):"";}
    static string Id(string s){return Guid.ParseExact(s,"N").ToString("N");}
    static string NewId(){return Guid.NewGuid().ToString("N");}
    static string Hash(byte[] data){
        if(data==null)return "absent";
        using(var sha=SHA256.Create())return BitConverter.ToString(sha.ComputeHash(data)).Replace("-","");
    }
    static byte[] Read(string p){
        try{if(new FileInfo(p).Length>8000000)throw new Exception("File exceeds 8 MB.");return File.ReadAllBytes(p);}
        catch(FileNotFoundException){return null;}
    }
    static void Write(string p,byte[] data,string expected){
        string tmp=Path.Combine(Path.GetDirectoryName(p),Path.GetRandomFileName());
        try{
            using(var s=new FileStream(tmp,FileMode.CreateNew,FileAccess.Write)){s.Write(data,0,data.Length);s.Flush(true);}
            var old=Read(p);
            if(Hash(old)!=expected)throw new Exception("File changed. Review it and try again.");
            if(old==null)File.Move(tmp,p);
            else {
                File.WriteAllBytes(PathOf("Backups/"+Hash(old)+".bak"),old);
                File.Replace(tmp,p,null);
            }
        }finally{if(File.Exists(tmp))File.Delete(tmp);}
    }
    static void Save(string p,object data){
        Write(p,Utf8.GetBytes(Json.Serialize(data)),Hash(Read(p)));
    }
    static Map Load(string p){
        var bytes=Read(p);
        return bytes==null?new Map():Json.Deserialize<Map>(Utf8.GetString(bytes));
    }
    static string Run(string command,string[] args,string input=null,string cwd=null){
        var exe=Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ProgramFiles),
            command=="git" ? @"Git\cmd\git.exe" : @"GitHub CLI\gh.exe");
        if(!File.Exists(exe))throw new Exception("Install "+command+" in Program Files first.");
        var info=new ProcessStartInfo(exe,string.Join(" ",args.Select(a=>{
            if(a.Contains("\"")||a.EndsWith("\\")||a.Any(char.IsControl))throw new Exception("Invalid argument");
            return "\""+a+"\"";
        }))){
            UseShellExecute=false,CreateNoWindow=true,RedirectStandardInput=true,
            RedirectStandardOutput=true,RedirectStandardError=true,StandardOutputEncoding=Utf8,
            WorkingDirectory=cwd??Root
        };
        info.EnvironmentVariables["GIT_TERMINAL_PROMPT"]="0";
        info.EnvironmentVariables["GH_PROMPT_DISABLED"]="1";
        using(var p=Process.Start(info)){
            var output=p.StandardOutput.ReadToEndAsync();
            var error=p.StandardError.ReadToEndAsync();
            if(input!=null){var b=Utf8.GetBytes(input);p.StandardInput.BaseStream.Write(b,0,b.Length);}
            p.StandardInput.Close();
            if(!p.WaitForExit(90000)){p.Kill();throw new Exception("Timed out. Verify the destination before retrying.");}
            if(p.ExitCode!=0)throw new Exception(command+": "+error.Result.Trim());
            return output.Result.Trim();
        }
    }
    static string Git(string dir,params string[] args){
        return Run("git",new[]{"--literal-pathspecs"}.Concat(args).ToArray(),null,dir);
    }
    static string Api(Map d){
        string repo=Get(d,"repo"), path=Get(d,"path"), branch=Get(d,"branch");
        if(!System.Text.RegularExpressions.Regex.IsMatch(repo,@"^[\w.-]+/[\w.-]+$")||
           !System.Text.RegularExpressions.Regex.IsMatch(branch,@"^[\w][\w./-]*$")||
           !System.Text.RegularExpressions.Regex.IsMatch(path,@"^[\w ./-]+\.html?$",System.Text.RegularExpressions.RegexOptions.IgnoreCase)||
           path.Split('/').Any(s=>s==""||s=="."||s=="..")||repo.Split('/').Any(s=>s=="."||s==".."))
             throw new Exception("Expected owner/repository, branch and a relative HTML path.");
        return "repos/"+repo+"/contents/"+string.Join("/",path.Split('/').Select(Uri.EscapeDataString));
    }
    static string Gh(string endpoint,string body=null){
        return Run("gh",new[]{"api","--hostname","github.com",endpoint}.Concat(
            body==null?new string[0]:new[]{"--method","PUT","--input","-"}).ToArray(),body);
    }
    static byte[] Remote(Map d,out string sha){
        sha="";
        string raw;
        try{raw=Gh(Api(d)+"?ref="+Uri.EscapeDataString(Get(d,"branch")));}
        catch(Exception e){if(e.Message.Contains("HTTP 404"))return null;throw;}
        var obj=Json.Deserialize<Map>(raw);
        if(Get(obj,"encoding")!="base64"||Get(obj,"type")!="file")throw new Exception("Expected a regular GitHub file below 1 MB.");
        sha=Get(obj,"sha");
        return Convert.FromBase64String(Get(obj,"content"));
    }
    static bool Ask(string msg){
        return MessageBox.Show(msg,"Start Page Builder",MessageBoxButtons.YesNo,MessageBoxIcon.Question,
            MessageBoxDefaultButton.Button2,MessageBoxOptions.DefaultDesktopOnly)==DialogResult.Yes;
    }
    static string Label(Map d){
        return Get(d,"kind")=="github"?Get(d,"repo")+" @ "+Get(d,"branch")+" / "+Get(d,"path"):Get(d,"path")+" ("+Get(d,"kind")+")";
    }
    static string Deploy(Map d,byte[] data,bool rollback){
        string kind=Get(d,"kind"), path=Get(d,"path"), sha="", dir=Path.GetDirectoryName(path), file=Path.GetFileName(path);
        bool remote=kind=="github", git=kind=="commit"||kind=="push";
        if(!new[]{".html",".htm"}.Contains(Path.GetExtension(path).ToLowerInvariant()))throw new Exception("Choose an HTML destination.");
        if(remote && data.Length>1000000)throw new Exception("Direct publication supports up to 1 MB.");
        if(!remote&&!Path.IsPathRooted(path))throw new Exception("Choose a full path.");
        if(git){
            if(Git(dir,"branch","--show-current")!=Get(d,"branch"))throw new Exception("Checkout the saved branch first.");
            if(Git(dir,"status","--porcelain","--",file)!="")throw new Exception("Target has uncommitted edits. Review them in Git first.");
            if(kind=="push"){
                Git(dir,"fetch","origin",Get(d,"branch"));
                if(Git(dir,"rev-parse","HEAD")!=Git(dir,"rev-parse","FETCH_HEAD"))
                    throw new Exception("Local and origin branches differ. Sync them before deploying.");
            }
        }
        var old=remote?Remote(d,out sha):Read(path);
        string prior=Hash(old), next=Hash(data);
        if(prior==next){d["hash"]=next;return "Already identical";}
        string warning=prior!=Get(d,"hash")?"\nNew destination or external changes detected. Check before replacing.\n":"";
        if(!Testing&&!Ask((rollback?"Restore previous version to ":"Publish to ")+Label(d)+"?\n"+warning+
           (git?"\nOnly use a trusted repository. Branch: "+Get(d,"branch"):"")+
           (remote||kind=="push"?"\nThis may publish your personal links publicly.":"")))throw new Exception("Cancelled");
        if(old!=null)File.WriteAllBytes(PathOf("Backups/"+prior+".bak"),old);
        if(remote){
            var body=new Map{{"message","Update start page "+path},{"branch",Get(d,"branch")},{"content",Convert.ToBase64String(data)}};
            if(sha!="")body.Add("sha",sha);
            Gh(Api(d),Json.Serialize(body));
        }else{
            Write(path,data,prior);
            if(git){
                Git(dir,"add","--",file);
                Git(dir,"commit","--only","-m","Update start page "+file,"--",file);
                if(kind=="push")Git(dir,"push","origin","HEAD:refs/heads/"+Get(d,"branch"));
            }
        }
        d["hash"]=next;
        if(old!=null)d["backup"]=prior;
        d["time"]=DateTime.Now.ToString("g");
        return rollback?"Restored":"Published";
    }
    static object Handle(Map m){
        string op=Get(m,"op"), id=Get(m,"id");
        if(m.ContainsKey("folder")&&Get(m,"folder")!=Home)throw new Exception("Library changed. Reopen the application.");
        if(new[]{"choose","preferences","loose","readHtml","preview","deleted"}.Contains(op))return LibraryAction(m,op);
        string library=PathOf("Library/catalog.json");
        if(op=="library")return Load(library);
        if(op=="update"){
            using(var web=new WebClient()){
                web.Encoding=Utf8;
                var body=web.DownloadString("https://markbeachill.github.io/start-page-builder/library.json");
                var data=Json.Deserialize<Map>(body);
                if(Get(data,"format")!="1"||!(data["items"] is System.Collections.ArrayList))throw new Exception("Unsupported library.");
                return data;
            }
        }
        if(op=="install"){Save(library,m["data"]);return true;}
        if(op=="list")return Directory.GetFiles(PathOf("Projects"),"*.json").Select(p=>Load(p)).ToArray();
        if(op=="personal")return Directory.GetFiles(PathOf("My Library"),"*.json",SearchOption.AllDirectories).Select(p=>Load(p)).ToArray();
        if(op=="keep"){
            string type=Get(m,"type");
            if(!new[]{"Templates","Sections","Links","Themes"}.Contains(type))throw new Exception("Unknown type");
            Save(PathOf("My Library/"+type+"/"+NewId()+".json"),m["data"]);return true;
        }
        if(op=="folders"){Process.Start("explorer.exe","\""+Root+"\"");return true;}
        string project=PathOf("Projects/"+Id(id)+".json"), state=PathOf("Deployment/"+Id(id)+".json");
        if(op=="save")return StorePage(m,project);
        if(new[]{"open","trash","history","revision","log"}.Contains(op))return PageAction(m,op,id,project);
        var targets=Load(state);
        if(op=="targets")return targets;
        if(op=="add"){
            string kind=Get(m,"kind");
            var dest=new Map{{"kind",kind}};
            if(kind=="github"){
                dest["repo"]=Get(m,"repo");dest["path"]=Get(m,"path");dest["branch"]=Get(m,"branch");Api(dest);
            }else{
                if(!new[]{"copy","commit","push"}.Contains(kind))throw new Exception("Invalid destination");
                using(var dlg=new SaveFileDialog{Filter="Start page|*.html;*.htm",FileName="index.html",OverwritePrompt=false,RestoreDirectory=true,InitialDirectory=Home}){
                    using(var owner=new Form{TopMost=true,Opacity=0,ShowInTaskbar=false}){
                        owner.Show();
                        if(dlg.ShowDialog(owner)!=DialogResult.OK)return targets;
                    }
                    if(String.Equals(Path.GetDirectoryName(dlg.FileName),Home,StringComparison.OrdinalIgnoreCase))
                        throw new Exception("The library already contains your saved HTML. Pick a separate publish location.");
                    dest["path"]=dlg.FileName;
                    if(kind!="copy"){
                        if(!Ask("Use this trusted Git checkout? "+dlg.FileName))return targets;
                        var branch=Git(Path.GetDirectoryName(dlg.FileName),"branch","--show-current");
                        if(branch=="")throw new Exception("Select a named branch.");
                        dest["branch"]=branch;
                    }
                }
            }
            targets[NewId()]=dest;Save(state,targets);return targets;
        }
        string key=Id(Get(m,"key"));
        if(op=="toggle"){
            var target=(Map)targets[key];target["disabled"]=!true.Equals(target.ContainsKey("disabled")?target["disabled"]:false);
            Save(state,targets);return targets;
        }
        if(op=="remove"){targets.Remove(key);Save(state,targets);return targets;}
        if(op!="deploy"&&op!="rollback")throw new Exception("Unknown action");
        var d=(Map)targets[key];
        string result;
        try{
            var bytes=op=="deploy"?Utf8.GetBytes(Get(m,"html")):Read(PathOf("Backups/"+Get(d,"backup")+".bak"));
            if(bytes==null||!Utf8.GetString(bytes).Contains("spb-menu-config")&&op=="deploy")throw new Exception("Missing page");
            if(op=="rollback"&&Hash(bytes)!=Get(d,"backup"))throw new Exception("Backup changed");
            result=Deploy(d,bytes,op=="rollback");
            d["version"]=op=="deploy"?Get(m,"version"):"";
        }catch(Exception e){result="Incomplete: "+e.Message;}
        d["result"]=result;
        Save(state,targets);
        File.AppendAllText(PathOf("Deployment/"+id+".log"),Json.Serialize(new{date=DateTime.Now,target=Label(d),result})+Environment.NewLine);
        return result;
    }
    static void Serve(TcpListener server){
        var client=server.AcceptTcpClient();
        var worker=new Thread(()=>{
            using(client)try{
                client.ReceiveTimeout=12000;client.SendTimeout=12000;
                var stream=client.GetStream();
                var raw=new StringBuilder();
                while(raw.Length<16384){
                    int c=stream.ReadByte();if(c<0)return;raw.Append((char)c);
                    if(c==10&&raw.Length>=4&&raw.ToString(raw.Length-4,4)=="\r\n\r\n")break;
                }
                if(raw.Length>=16384)return;
                var lines=raw.ToString().Split(new[]{"\r\n"},StringSplitOptions.RemoveEmptyEntries);
                var request=lines[0].Split(' ');
                if(request.Length!=3||!request[1].StartsWith("/"))return;
                var headers=new Dictionary<string,string>(StringComparer.OrdinalIgnoreCase);
                foreach(string l in lines.Skip(1)){
                    int i=l.IndexOf(':');if(i<1)return;
                    headers.Add(l.Substring(0,i),l.Substring(i+1).Trim());
                }
                if("http://"+headers["Host"]!=Origin||headers.ContainsKey("Transfer-Encoding"))return;
                string path=request[1].Substring(1),type="application/json",status="200 OK";
                byte[] bytes;
                if(request[0]=="GET"&&Site.TryGetValue(path,out bytes)){
                    type=path.EndsWith(".html")?"text/html":path.EndsWith(".js")?"text/javascript":path.EndsWith(".css")?"text/css":"application/json";
                }else if(request[0]=="POST"&&path=="api"&&headers.ContainsKey("Origin")&&headers["Origin"]==Origin&&headers.ContainsKey("X-Builder")&&headers["X-Builder"]==Key){
                    int length=int.Parse(headers["Content-Length"]);if(length<0||length>8000000)return;
                    var buf=new byte[length];int pos=0;
                    while(pos<length){int n=stream.Read(buf,pos,length-pos);if(n==0)return;pos+=n;}
                    lock(Json)try{bytes=Utf8.GetBytes(Json.Serialize(new{value=Handle(Json.Deserialize<Map>(Utf8.GetString(buf)))}));}
                    catch(Exception e){bytes=Utf8.GetBytes(Json.Serialize(new{error=e.Message}));}
                }else{status="403 Forbidden";bytes=new byte[0];}
                string response="HTTP/1.1 "+status+"\r\nContent-Type: "+type+"; charset=utf-8\r\nContent-Length: "+bytes.Length+
                    "\r\nConnection: close\r\nCache-Control: no-store\r\nReferrer-Policy: no-referrer\r\nX-Content-Type-Options: nosniff\r\n"+
                    "Content-Security-Policy: default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action https://www.google.co.uk https://www.google.com https://www.bing.com https://duckduckgo.com\r\n\r\n";
                var prefix=Encoding.ASCII.GetBytes(response);
                stream.Write(prefix,0,prefix.Length);stream.Write(bytes,0,bytes.Length);
            }catch(Exception ex){Debug.WriteLine(ex.Message);}
        });
        worker.SetApartmentState(ApartmentState.STA);worker.IsBackground=true;worker.Start();
    }
    [STAThread] static void Main(string[] args){
        try{
            Application.EnableVisualStyles();
            ServicePointManager.SecurityProtocol=SecurityProtocolType.Tls12;
            Root=Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.MyDocuments),"Start Page Builder");
            Testing=args.Contains("--test");
#if UI_TEST
            Testing=true;
#endif
            if(Testing)Root=Path.Combine(Path.GetTempPath(),Path.GetRandomFileName());
            var config=Testing?Root:Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),"Start Page Builder");
            Directory.CreateDirectory(config);
            Preferences=Path.Combine(config,"preferences.json");
            string selected=Get(Load(Preferences),"folder");
            if(Directory.Exists(selected))Root=selected;
            using(var zip=new ZipArchive(Assembly.GetExecutingAssembly().GetManifestResourceStream("site.zip"))){
                foreach(var entry in zip.Entries)using(var mem=new MemoryStream()){
                    using(var s=entry.Open())s.CopyTo(mem);
                    Site.Add(entry.FullName.Replace('\\','/'),mem.ToArray());
                }
            }
            Library(Root);
            {
                var server=new TcpListener(IPAddress.Loopback,0);
                server.Start();Origin="http://127.0.0.1:"+((IPEndPoint)server.LocalEndpoint).Port;
                if(args.Contains("--test")){Test(server);return;}
                var url=Origin+"/builder.html#"+Key;
#if UI_TEST
                Console.WriteLine(url);
                while(true)Serve(server);
#else
                var edge=Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ProgramFilesX86),@"Microsoft\Edge\Application\msedge.exe");
                if(File.Exists(edge))Process.Start(edge,"--app="+url);else Process.Start(url);
                var stop=new Thread(()=>{using(var f=new Form{Text="Start Page Builder",Width=396,Height=155,StartPosition=FormStartPosition.CenterScreen}){
                    var btn=new Button{Text="Open My Start Pages",Dock=DockStyle.Bottom,Height=36};
                    btn.Click+=(s,e)=>Process.Start(url);
                    f.Controls.Add(new Label{Text="Keep this window open while editing. Close it to stop the local app. Save your pages before closing.",Dock=DockStyle.Fill,Padding=new Padding(12)});
                    f.Controls.Add(btn);Application.Run(f);
                }server.Stop();Cleanup();});
                stop.SetApartmentState(ApartmentState.STA);stop.Start();
                while(stop.IsAlive)try{Serve(server);}catch(SocketException){break;}catch(InvalidOperationException){break;}
#endif
            }
        }catch(Exception e){if(Testing){Console.Error.WriteLine(e);Environment.ExitCode=1;return;}MessageBox.Show(e.Message,"Start Page Builder");}
    }
    static void Test(TcpListener server){
        if(!Site.ContainsKey("assets/workspace.js"))throw new Exception("Missing workspace");
        string p=PathOf("Start Pages/test.html");
        Write(p,Utf8.GetBytes("first"),"absent");
        var hash=Hash(Read(p));Write(p,Utf8.GetBytes("second"),hash);
        if(File.ReadAllText(PathOf("Backups/"+hash+".bak"))!="first")throw new Exception("Backup");
        try{Write(p,new byte[0],hash);throw new Exception("Conflict not detected");}catch(Exception e){if(!e.Message.StartsWith("File changed"))throw;}
        var t=new Thread(()=>{for(int i=0;i<3;i++)Serve(server);});
        t.IsBackground=true;t.Start();
        using(var w=new WebClient()){
            w.Proxy=null;ServicePointManager.Expect100Continue=false;
            if(!w.DownloadString(Origin+"/builder.html").Contains("workspace.js"))throw new Exception("UI");
            try{w.UploadString(Origin+"/api","{}");throw new Exception("Access check");}catch(WebException e){if(((HttpWebResponse)e.Response).StatusCode!=HttpStatusCode.Forbidden)throw;}
            w.Headers["Origin"]=Origin;w.Headers["X-Builder"]=Key;
            if(!w.UploadString(Origin+"/api","{\"op\":\"library\"}").Contains("typical-uk-user"))throw new Exception("Catalogue");
        }
        string id=NewId();
        var model=new Map{{"id",id},{"op","save"},{"html","<!DOCTYPE html><!--spb-menu-config-->"},{"data",new Map{{"title","Sample"},{"filename","Sample.html"}}}};
        var first=(string)Handle(model);
        model["version"]=first;model["html"]+="test";
        model["version"]=Handle(model);
        if(!File.ReadAllText(HtmlPath("Sample.html")).EndsWith("test"))throw new Exception("HTML");
        model["op"]="preview";Handle(model);Cleanup();
        model["op"]="revision";model["revision"]=first;
        if(Get((Map)Handle(model),"version")!=first)throw new Exception("Revision");
        if(((Map[])Handle(new Map{{"op","list"}})).Length!=1)throw new Exception("Project");
        model["op"]="trash";Handle(model);if(File.Exists(HtmlPath("Sample.html")))throw new Exception("Trash");
        var target=new Map{{"kind","copy"},{"path",p}};
        var content=Utf8.GetBytes("test spb-menu-config");
        Deploy(target,content,false);
        Deploy(target,Read(PathOf("Backups/"+Get(target,"backup")+".bak")),true);
        if(File.ReadAllText(p)!="second")throw new Exception("Rollback");
        if(Environment.GetEnvironmentVariable("SPB_GIT_TEST")=="1"){
            string dir=PathOf("Start Pages");
            Git(dir,"init","-b","main");
            Git(dir,"config","user.name","Builder Test");
            Git(dir,"config","user.email","test@example.invalid");
            Git(dir,"add","test.html");Git(dir,"commit","-m","initial");
            File.WriteAllText(Path.Combine(dir,"other.txt"),"unrelated");Git(dir,"add","other.txt");
            target["kind"]="commit";target["branch"]="main";Deploy(target,content,false);
            if(Git(dir,"diff","--cached","--name-only")!="other.txt")throw new Exception("Index isolation");
            if(Environment.GetEnvironmentVariable("SPB_PUSH_TEST")=="1"){
            Git(Root,"init","--bare","origin.git");Git(dir,"remote","add","origin",PathOf("origin.git"));
            Git(dir,"push","origin","main");target["kind"]="push";
            Deploy(target,Utf8.GetBytes("next spb-menu-config"),false);
            if(Git(dir,"rev-parse","HEAD")!=Git(dir,"rev-parse","origin/main"))throw new Exception("Push");
            }
        }
        Console.WriteLine("PASS "+Root);
    }
}
