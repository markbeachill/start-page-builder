using System;
using System.IO;
using System.Text;
using System.Threading;
using System.Collections.Generic;
using System.Web.Script.Serialization;

class ResourceCheck {
    static void Main(){
        LinkProbe.Test();
        var json=new JavaScriptSerializer {MaxJsonLength=16000000};
        var urls=json.Deserialize<string[]>(File.ReadAllText("build/resource-urls.json"));
        var check=new LinkProbe();
        check.Start(urls,10,true);
        var results=new List<LinkProbe.Result>();
        do{
            Thread.Sleep(250);
            results.AddRange(check.Drain());
        }while(!check.done||!check.Empty);
        if(results.Count!=check.total)throw new Exception("Incomplete results.");
        File.WriteAllText("build/resource-results.json",json.Serialize(results),new UTF8Encoding(false));
        Console.WriteLine("Checked "+results.Count+" catalogue addresses.");
    }
}
