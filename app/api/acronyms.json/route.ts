import { acronymsData } from "../../lib/acronyms";
import { siteConfig } from "../../lib/site";

export const dynamic = "force-static";

export function GET() {
  return Response.json(
    {
      name: siteConfig.name,
      url: siteConfig.url,
      license: "Public reference dataset",
      count: acronymsData.length,
      acronyms: acronymsData,
    },
    {
      headers: {
        "Access-Control-Allow-Origin": "*",
        "Cache-Control": "public, max-age=3600, s-maxage=86400",
      },
    },
  );
}
