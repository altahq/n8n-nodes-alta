# @altahq/n8n-nodes-alta

This is the official n8n community node for [Alta](https://www.altahq.com). Alta is the AI platform built for go-to-market teams.

Use it to send people to your Alta campaigns, act on replies and calls, and keep your Do Not Contact list up to date.

[Installation](#installation) | [Credentials](#credentials) | [Operations](#operations) | [Trigger](#trigger) | [Example workflows](#example-workflows) | [Limits](#limits) | [Resources](#resources)

## Installation

Follow the [installation guide](https://docs.n8n.io/integrations/community-nodes/installation/) in the n8n community nodes documentation and enter the package name `@altahq/n8n-nodes-alta`.

## Credentials

You need an Alta account on a paid plan.

1. In Alta, open **User Profile > API tokens** and create a token. Each user has one active token. Creating a new one turns off the previous one.
2. In n8n, create an **Alta API** credential and paste the token into **API Token**.
3. If your Alta user belongs to more than one account, also fill in **Account ID**. Leave it empty otherwise.

n8n checks the credential when you save it. The node can do what your Alta user is allowed to do.

## Operations

| Resource         | Operations                                  |
| ---------------- | ------------------------------------------- |
| Call             | Get, Get Many                               |
| Campaign         | Add Prospects, Get, Get Many, Pause, Resume |
| Do Not Contact   | Add, Delete, Get Many                       |
| Email Message    | Get, Get Many                               |
| LinkedIn Message | Get, Get Many                               |
| Person           | Get                                         |
| Prospect         | Get, Get Many, Pause, Resume                |

The node reads messages and calls. It does not send messages or place calls.

You can also attach the Alta node to an n8n AI Agent as a tool.

### Add prospects to a campaign

**If the campaign is active, outreach to the people you add starts automatically.** If it is a draft or paused, they only join the audience.

- Each input item is one person. The node groups up to 20 people of the same campaign into one request.
- Each person needs an email, a LinkedIn URL, a LinkedIn profile ID or a phone number, or all of first name, last name and company.
- The campaign needs an audience. If Alta replies that the audience list is missing, open the campaign in Alta and set up its audience.
- The result says `sent`, because Alta can leave out people who exceed the audience limit of your account.
- If Alta rejects one person in a request, nobody from that request is sent.

### Do Not Contact entries

| Identifier type | What to enter                                                                                                     |
| --------------- | ----------------------------------------------------------------------------------------------------------------- |
| Email           | An email address. The node sends it in lowercase.                                                                 |
| Domain          | A company domain, like `example.com`                                                                              |
| Phone           | International format, like `+12025550123`. Adding a phone number does not pause outreach that is already running. |
| LinkedIn        | The numeric LinkedIn member ID. Profile URLs are not accepted, because Alta matches only the member ID.           |

To delete an entry, enter it exactly as **Get Many** returns it. **Get Many** returns domain entries only when you set the **Identifier Type** filter to **Domain**.

## Trigger

**Alta Trigger** checks Alta on the schedule you set and starts the workflow for each new item.

| Event              | Starts when                    |
| ------------------ | ------------------------------ |
| New Call           | A call has ended               |
| New Campaign       | A campaign is created          |
| New Email Reply    | A prospect replies by email    |
| New LinkedIn Reply | A prospect replies on LinkedIn |

The first scheduled check after you activate the workflow only sets the starting point, so older items do not start it. You can limit the two reply events to one campaign.

## Example workflows

### Look up the person behind each new reply

Copy this JSON and paste it onto the n8n canvas, then choose your Alta credential in both nodes. Add a Slack, email or CRM node at the end to pass the reply on.

```json
{
	"nodes": [
		{
			"name": "Alta Trigger",
			"type": "@altahq/n8n-nodes-alta.altaTrigger",
			"typeVersion": 1,
			"position": [0, 0],
			"parameters": {
				"pollTimes": { "item": [{ "mode": "everyX", "value": 5, "unit": "minutes" }] },
				"event": "emailReplyReceived"
			}
		},
		{
			"name": "Get Person",
			"type": "@altahq/n8n-nodes-alta.alta",
			"typeVersion": 1,
			"position": [220, 0],
			"parameters": {
				"resource": "person",
				"operation": "get",
				"personId": "={{ $json.personId }}"
			}
		}
	],
	"connections": {
		"Alta Trigger": { "main": [[{ "node": "Get Person", "type": "main", "index": 0 }]] }
	}
}
```

### Send new leads to a campaign

1. Start with any node that returns people, such as a form, a spreadsheet or your CRM.
2. Add an **Alta** node with the resource **Campaign** and the operation **Add Prospects**.
3. Choose the campaign and map **Email**, **First Name**, **Last Name** and **Company** from the previous node.

## Limits

Alta allows 100 requests a minute per account, and 10 a minute for adding prospects. When the limit is reached, the Alta node waits for the time Alta asks for and tries again, up to three times. The trigger tries again at its next check.

## Resources

- [Alta API reference](https://docs.altahq.com/api-reference)
- [Alta support](https://support.altahq.com), or email support@altahq.com
- [n8n community nodes documentation](https://docs.n8n.io/integrations/community-nodes/)
- [Privacy policy](https://www.altahq.com/privacy-policy)

## License

[MIT](LICENSE)
