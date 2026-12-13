// Generate loopback-only examples. No actual credentials enter the UI or clipboard.
export function clientExample(language: string, origin: string, id: string) {
  if (!/^http:\/\/(127\.0\.0\.1|localhost):\d+$/.test(origin) || !/^[a-zA-Z0-9-]{1,64}$/.test(id))
    throw Error("Invalid local address or profile");
  const url = origin + "/devices/" + id;
  if (language === "node")
    return `import { env } from "node:process"
if (!env.STATELENS_TOKEN) throw Error("Set STATELENS_TOKEN")
const response = await fetch("${url}/events?limit=5", {
  redirect: "error",
  headers: { Authorization: "Bearer " + env.STATELENS_TOKEN }
})
if (!response.ok) throw Error("HTTP " + response.status)
console.log(JSON.stringify(await response.json()))`;
  if (language === "python")
    return `import os, http.client, json
client = http.client.HTTPConnection("${new URL(origin).host}", timeout=5)
auth = "Bearer " + os.environ["STATELENS_TOKEN"]
client.request("GET", "/devices/${id}/events?limit=5", headers={"Authorization": auth})
response = client.getresponse()
if response.status != 200:
    raise RuntimeError(response.status)
print(json.dumps(json.load(response)))
client.close()`;
  const request = 'curl --noproxy "*" -fsS -H "Authorization: Bearer $STATELENS_TOKEN" ';
  if (language === "stream") return request + '-N "' + origin + '/stream"';
  return request + '"' + url + '/events?limit=5"';
}
