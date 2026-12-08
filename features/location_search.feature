@location-search
Feature: City and Town Location Discovery for Typeahead UX
  As a traveller searching for a destination in the frontend search bar
  I want to search by partial or full city and town names
  So that I can quickly select the exact destination even when multiple cities share similar names

  Background:
    Given the Open-Meteo geocoding service is available

  Rule: Partial and full location queries return disambiguated candidate matches

    @smoke
    Scenario: Partial city prefix returns candidate matches with disambiguating metadata
      When I search for locations matching "Lon"
      Then the location search response status should be 200
      And the location search response should conform to the LocationSearchResponse contract
      And the location matches should include:
        | name       | region     | country        | countryCode | timezone            |
        | London     | England    | United Kingdom | GB          | Europe/London       |
        | London     | Ontario    | Canada         | CA          | America/Toronto     |
        | Long Beach | California | United States  | US          | America/Los_Angeles |

    Scenario: Homonym city query returns distinct location identifiers for frontend disambiguation
      When I search for locations matching "Paris"
      Then the location search response status should be 200
      And the location search response should conform to the LocationSearchResponse contract
      And the location matches should contain distinct identifiers for "Paris" in countries "FR, US"

    Scenario: Result limit parameter caps the number of typeahead suggestions returned
      When I search for locations matching "Lon" with a limit of 2
      Then the location search response status should be 200
      And the location search response should return at most 2 matches

  Rule: User input is normalized for real-world typing habits and clean empty states

    Scenario: Surrounding whitespace and lowercase input are normalized before matching
      When I search for locations matching "  chamonix  "
      Then the location search response status should be 200
      And the top location match should be "Chamonix-Mont-Blanc" in country "FR"

    Scenario Outline: Uppercase and diacritic-free queries match accented destination names
      When I search for locations matching "<typedInput>"
      Then the location search response status should be 200
      And the top location match should be "<expectedCity>" in country "<expectedCountryCode>"

      Examples:
        | typedInput | expectedCity | expectedCountryCode |
        | ZURICH     | Zürich       | CH                  |
        | sao paulo  | São Paulo    | BR                  |

    Scenario Outline: Town and city names containing hyphens, periods, and apostrophes resolve accurately
      When I search for locations matching "<typedInput>"
      Then the location search response status should be 200
      And the top location match should be "<expectedCity>" in country "<expectedCountryCode>"

      Examples:
        | typedInput          | expectedCity        | expectedCountryCode |
        | Stratford-upon-Avon | Stratford-upon-Avon | GB                  |
        | St. John's          | St. John's          | CA                  |
        | St Johns            | St. John's          | CA                  |

    Scenario: Unmatched city prefix returns an empty match list instead of an error state
      When I search for locations matching "Xyzzyville"
      Then the location search response status should be 200
      And the location search response should conform to the LocationSearchResponse contract
      And the location search response should contain 0 matches
