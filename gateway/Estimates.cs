using System.Security.Cryptography;
using System.Text;
using System.Text.Json;

sealed class Estimates {
    record Receipt(string Owner, string TaskId, DateTimeOffset Until);
    readonly Dictionary<string,Receipt> open = new();
    readonly Dictionary<string,(long Reports,long Minutes)> totals = new();
    readonly byte[] key = RandomNumberGenerator.GetBytes(32);
    string Owner(string sid,string[] roles) => Convert.ToHexString(HMACSHA256.HashData(key,Encoding.UTF8.GetBytes(sid+"|"+string.Join(",",roles))));
    public string? Issue(string sid, string[] roles, string task) {
        lock(open) {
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
            open.Remove(code.GetString()!);
            var prior=totals.GetValueOrDefault(receipt.TaskId);
            totals[receipt.TaskId]=(prior.Reports+1,prior.Minutes+minutes);
            return Results.Ok(new {recorded=true});
        }
    }
    public object Summary() {
        lock(open) return totals.ToDictionary(x=>x.Key,x=>new {reports=x.Value.Reports,minutes=x.Value.Minutes});
    }
}
