const campaignParameters = new URLSearchParams(window.location.search);

if (
  campaignParameters.get("utm_source") === "chatgpt" &&
  campaignParameters.get("utm_campaign") === "offisen_english_test"
) {
  const storeLinks = document.querySelectorAll(
    'a[href="https://apps.microsoft.com/detail/9NQ13MNJ5KTF"]'
  );

  for (const link of storeLinks) {
    const storeUrl = new URL(link.href);
    storeUrl.searchParams.set("cid", "chatgpt-ads-test");
    link.href = storeUrl.href;
  }
}