using System.Security.Cryptography;
using System.Text;
using System.Text.Json;

sealed class Estimates {
    record Receipt(string Owner, string TaskId, DateTimeOffset Until);
    readonly Dictionary<string,Receipt> open = new();
    record Totals(long Count, long Reports, long Minutes);
    record Snapshot(DateTimeOffset Since, Dictionary<string,Totals> Tasks);
    readonly Snapshot data;
    readonly string? path;
    // One writer per directory. Hold the lease for the gateway lifetime.
    readonly FileStream? lease;
    public Estimates(string? directory) {
        data = new(DateTimeOffset.UtcNow, new());
        if (directory is null) return;
        if (!Path.IsPathFullyQualified(directory) || !Directory.Exists(directory))
            throw new InvalidOperationException("Invalid MI_METRICS_DIR");
        lease = new FileStream(Path.Combine(directory,"writer.lock"),FileMode.OpenOrCreate,FileAccess.ReadWrite,FileShare.None);
        path = Path.Combine(directory,"usage.json");
        try {
            using var stream = File.OpenRead(path);
            if (stream.Length > 65536) throw new InvalidDataException();
            data = JsonSerializer.Deserialize<Snapshot>(stream) ?? throw new InvalidDataException();
            if (data.Since == default || data.Since > DateTimeOffset.UtcNow || data.Tasks.Count > 100 ||
                data.Tasks.Any(p => !System.Text.RegularExpressions.Regex.IsMatch(p.Key,@"\A[a-z]+\.[a-z]+\z")
                    || p.Value.Count < 1 || p.Value.Reports < 0 || p.Value.Reports > p.Value.Count
                    || Math.Abs((decimal)p.Value.Minutes) > 480m * p.Value.Reports)) throw new InvalidDataException();
        } catch (FileNotFoundException) { }
    }
    void Save(string task, Totals next) {
        var copy = new Dictionary<string,Totals>(data.Tasks) { [task] = next };
        if (path is not null) {
            var temp = path + ".tmp";
            using (var stream = new FileStream(temp, FileMode.Create, FileAccess.Write, FileShare.None)) {
                JsonSerializer.Serialize(stream, new Snapshot(data.Since,copy));
                stream.Flush(true);
            }
            File.Move(temp,path,true);
        }
        data.Tasks[task] = next;
    }
    public string Admin(string[] roles, string[] mapped) {
        lock(open) return JsonSerializer.Serialize(new {
            roles, mapped, request = new {action="admin"}, since=data.Since,
            counts=data.Tasks.ToDictionary(x=>x.Key,x=>x.Value.Count),
            estimates=data.Tasks.Where(x=>x.Value.Reports>0).ToDictionary(x=>x.Key,x=>new {reports=x.Value.Reports,minutes=x.Value.Minutes}),
            persistent=path is not null
        });
    }
    readonly byte[] key = RandomNumberGenerator.GetBytes(32);
    string Owner(string sid,string[] roles) => Convert.ToHexString(HMACSHA256.HashData(key,Encoding.UTF8.GetBytes(sid+"|"+string.Join(",",roles))));
    public string? Issue(string sid, string[] roles, string task) {
        lock(open) {
            var prior = data.Tasks.GetValueOrDefault(task) ?? new Totals(0,0,0);
            Save(task, prior with {Count=checked(prior.Count+1)});
            var now = DateTimeOffset.UtcNow;
            foreach(var pair in open.Where(x=>x.Value.Until<=now).ToArray()) open.Remove(pair.Key);
            if(open.Count>=2000) return null;
            var code=Convert.ToHexString(RandomNumberGenerator.GetBytes(16));
            open.Add(code,new(Owner(sid,roles),task,now.AddMinutes(30)));
            return code;
        }
    }
    public IResult Record(string sid,string[] roles,JsonElement input) {
        if(!input.TryGetProperty("minutes",out var field) || field.ValueKind!=JsonValueKind.Number
            || !field.TryGetInt32(out int minutes) || minutes is < -480 or > 480
            || !input.TryGetProperty("feedback",out var code) || code.ValueKind!=JsonValueKind.String)
            return Results.BadRequest();
        lock(open) {
            if(!open.TryGetValue(code.GetString()!,out var receipt) || receipt.Owner!=Owner(sid,roles)
                || receipt.Until<=DateTimeOffset.UtcNow) return Results.StatusCode(403);
            var prior=data.Tasks[receipt.TaskId];
            Save(receipt.TaskId,prior with {Reports=checked(prior.Reports+1),Minutes=checked(prior.Minutes+minutes)});
            open.Remove(code.GetString()!);
            return Results.Ok(new {recorded=true});
        }
    }
}
