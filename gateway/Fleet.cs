using System.Text.Json;

// Only operator-configured HTTPS peers. Use the dedicated app pool identity, never user credentials,
// cookies, client-supplied URLs or redirects. Peers expose health only.
sealed class Fleet {
    readonly Uri[] peers;
    readonly HttpClient client;
    public Fleet(string? hosts) {
        var list=hosts?.Split(',',StringSplitOptions.TrimEntries)??[];
        if(list.Length>12 || list.Any(x=>Uri.CheckHostName(x)!=UriHostNameType.Dns || !x.Contains('.')))
            throw new Exception("Invalid MI_PEERS");
        peers=list.Select(x=>new Uri("https://"+x+"/mi-health")).ToArray();
        var cache = new System.Net.CredentialCache();
        foreach(var peer in peers) cache.Add(peer,"Negotiate",System.Net.CredentialCache.DefaultNetworkCredentials);
        client = new(new HttpClientHandler {AllowAutoRedirect=false,UseProxy=false,UseCookies=false,Credentials=cache}) {
            Timeout=TimeSpan.FromSeconds(4), MaxResponseContentBufferSize=4096
        };
    }
    async Task<object> Read(Uri peer,CancellationToken ct) {
        try {
            var json=await client.GetStringAsync(peer,ct);
            using var doc=JsonDocument.Parse(json);
            var root=doc.RootElement;
            var version=root.GetProperty("version").GetString();
            if(root.GetProperty("ready").GetBoolean() && version is not null &&
                System.Text.RegularExpressions.Regex.IsMatch(version,@"\A[0-9a-f]{7,40}\z"))
                return new {host=peer.Host,ready=true,version};
        } catch(Exception) { }
        return new {host=peer.Host,ready=false};
    }
    public Task<object[]> Poll(CancellationToken ct) => Task.WhenAll(peers.Select(p=>Read(p,ct)));
}
