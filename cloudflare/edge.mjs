const clickEvents = new Map([
  ["/events/contact", "portfolio_contact"],
  ["/events/download-apple-silicon", "nearo_download_apple_silicon"],
  ["/events/download-intel", "nearo_download_intel"],
]);

export default {
  fetch(request) {
    const url = new URL(request.url);
    if (url.protocol === "http:") {
      url.protocol = "https:";
      if (url.pathname === "/nearo") url.pathname = "/nearo/";
      return Response.redirect(url.href, 308);
    }

    const event = clickEvents.get(url.pathname);
    if (!event) return new Response(null, { status: 404 });
    if (request.method !== "POST") {
      return new Response(null, { status: 405, headers: { Allow: "POST" } });
    }
    if (request.headers.get("Sec-Fetch-Site") !== "same-origin" &&
        request.headers.get("Origin") !== url.origin) {
      return new Response(null, { status: 403 });
    }
    console.log({ event });
    return new Response(null, { status: 204 });
  },
};
