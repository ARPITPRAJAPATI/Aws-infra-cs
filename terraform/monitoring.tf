# --- 1. SNS Topic + Email Subscription ---
resource "aws_sns_topic" "alerts" {
  name = "nf-alerts"
}

resource "aws_sns_topic_subscription" "email" {
  topic_arn = aws_sns_topic.alerts.arn
  protocol  = "email"
  endpoint  = var.alert_email
}

# --- 2. CloudWatch Alarm: UnHealthyHostCount >= 1 (60s) ---
resource "aws_cloudwatch_metric_alarm" "unhealthy_hosts" {
  alarm_name          = "nf-alarm-unhealthy-hosts"
  alarm_description   = "Triggers when at least 1 booking EC2 target is unhealthy for 60s"
  comparison_operator = "GreaterThanOrEqualToThreshold"
  evaluation_periods  = 1
  metric_name         = "UnHealthyHostCount"
  namespace           = "AWS/ApplicationELB"
  period              = 60
  statistic           = "Maximum"
  threshold           = 1
  treat_missing_data  = "notBreaching"

  dimensions = {
    LoadBalancer = aws_lb.booking.arn_suffix
    TargetGroup  = aws_lb_target_group.booking.arn_suffix
  }

  alarm_actions = [aws_sns_topic.alerts.arn]
  ok_actions    = [aws_sns_topic.alerts.arn]
}

# --- 3. FinOps: Monthly $10 Budget Alert (tracks GROSS usage before credits!) ---
resource "aws_budgets_budget" "monthly" {
  name         = "nf-monthly-budget-10usd"
  budget_type  = "COST"
  limit_amount = "10"
  limit_unit   = "USD"
  time_unit    = "MONTHLY"

  cost_types {
    include_credit = false
  }

  notification {
    comparison_operator        = "GREATER_THAN"
    threshold                  = 80
    threshold_type             = "PERCENTAGE"
    notification_type          = "ACTUAL"
    subscriber_email_addresses = [var.alert_email]
  }
}
