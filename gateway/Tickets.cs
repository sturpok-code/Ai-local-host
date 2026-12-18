using System.Security.Cryptography;
using System.Text;
using System.Text.Json;

// Only fingerprints live in memory. An approver must independently supply
// the same input and reproduce the result with their own permissions.
sealed class Tickets {
    record Ticket(string Owner, string Digest, DateTimeOffset Until);
    readonly Dictionary<string,Ticket> pending = new();
    readonly byte[] key = RandomNumberGenerator.GetBytes(32);
    string Hash(string value) => Convert.ToHexString(HMACSHA256.HashData(key,Encoding.UTF8.GetBytes(value)));
    public IResult Process(string action, string sid, JsonElement input, JsonElement result, string[] roles) {
        if (!result.TryGetProperty("department",out var field)) return Results.StatusCode(403);
        var dept = field.GetString()!;
        var digest = Hash(JsonSerializer.Serialize(new[]{dept,input.GetProperty("task").GetString(),
            input.GetProperty("source").GetString(), result.GetProperty("items").GetRawText()}));
        var owner = Hash(sid);
        lock(pending) {
            var now = DateTimeOffset.UtcNow;
            foreach(var pair in pending.Where(x=>x.Value.Until<=now).ToArray()) pending.Remove(pair.Key);
            if(action=="submit") {
                if(pending.Count>=500 || pending.Values.Count(x=>x.Owner==owner)>=10) return Results.StatusCode(429);
                var code = Convert.ToHexString(RandomNumberGenerator.GetBytes(16));
                pending.Add(code,new(owner,digest,now.AddMinutes(30)));
                return Results.Ok(new {code});
            }
            if(!roles.Contains(dept) || !roles.Contains(dept+"Manager")
                || !input.TryGetProperty("code",out var id) || id.ValueKind!=JsonValueKind.String
                || !pending.TryGetValue(id.GetString()!,out var entry) || entry.Owner==owner
                || entry.Digest!=digest) return Results.StatusCode(403);
            pending.Remove(id.GetString()!);
            return Results.Ok(new {approved=true, items=result.GetProperty("items").Clone()});
        }
    }
}
