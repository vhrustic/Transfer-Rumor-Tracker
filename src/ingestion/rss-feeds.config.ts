export interface RssFeedConfig {
  name: string;
  url: string;
}

export const RSS_FEEDS: RssFeedConfig[] = [
  { name: 'BBC Sport', url: 'https://feeds.bbci.co.uk/sport/football/rss.xml' },
  { name: 'The Guardian', url: 'https://www.theguardian.com/football/rss' },
  { name: 'Sky Sports', url: 'https://www.skysports.com/rss/11095' },
];
