import { BrowserRouter, Redirect, Route, Switch } from "react-router-dom";
import { useUser } from "./Firebase/config";
import Layout from "./components/Layout";
import { Loading } from "./components/ui";
import AdminCricAPI from "./Pages/Admin/CricAPI";
import AdminGames from "./Pages/Admin/Games";
import AdminUsers from "./Pages/Admin/Users";
import HallOfFame from "./Pages/User/HallOfFame";
import DuelRules from "./Pages/User/DuelRules";
import Duels from "./Pages/User/Duels";
import Home from "./Pages/User/Home";
import Leaderboard from "./Pages/User/Leaderboard";
import Login from "./Pages/User/Login";
import More from "./Pages/User/More";
import Picks from "./Pages/User/Picks";
import Results from "./Pages/User/Results";
import Rules from "./Pages/User/Rules";
import Trends from "./Pages/User/Trends";

function SignedIn() {
  return (
    <Layout>
      <Switch>
        <Route exact path={["/", "/predict", "/predict/:id", "/impact"]} component={Home} />
        <Route path="/predictions" component={Picks} />
        <Route path="/leaderboard" component={Leaderboard} />
        <Route path="/duels/how" component={DuelRules} />
        <Route path="/duels" component={Duels} />
        <Route path="/PastGames" component={Results} />
        <Route path="/trends" component={Trends} />
        <Route path="/halloffame" component={HallOfFame} />
        <Route path="/rules" component={Rules} />
        <Route path="/more" component={More} />
        <Route path="/admin/Users" component={AdminUsers} />
        <Route path="/admin/CricAPI" component={AdminCricAPI} />
        <Route path="/admin/Games" component={AdminGames} />
        <Redirect from="/admin" to="/admin/Games" />
        <Redirect to="/" />
      </Switch>
    </Layout>
  );
}

export default function App() {
  const user = useUser();
  if (user === undefined) return <Loading />;
  return (
    <BrowserRouter>
      <Switch>
        <Route
          path="/login"
          render={({ location }) =>
            user ? <Redirect to={location.state?.from || "/"} /> : <Login />
          }
        />
        <Route
          render={({ location }) =>
            user ? (
              <SignedIn key={user.uid} />
            ) : (
              <Redirect to={{ pathname: "/login", state: { from: location } }} />
            )
          }
        />
      </Switch>
    </BrowserRouter>
  );
}
